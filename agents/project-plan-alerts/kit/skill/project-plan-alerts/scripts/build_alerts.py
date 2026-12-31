"""Find the overdue and in-progress tasks in a project plan export and build the alert pack.

Usage:
  python scripts/build_alerts.py inspect <plan.xlsx or .csv>
      Lists the sheets, the heading row, the columns it would use, whether the
      export keeps the task hierarchy, and the top sections of the plan.
  python scripts/build_alerts.py run run-config.json
      Applies the two alert rules and writes, for the date in the config:
        plan-alerts-<date>.xlsx            the alert workbook
        plan-alerts-<date>-messages.html   one ready-to-send message per workstream
        plan-alerts-<date>-send-list.json  one entry per message, read by the email flow
        plan-alerts-<date>-summary.docx    the summary for the project management team
The layout of run-config.json is in references/run-config.md.
"""
import csv
import datetime
import html
import json
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import render_document as rd  # noqa: E402

SYNONYMS = {
    "task": ["task name", "task", "activity", "name", "description", "primary column", "milestone"],
    "start": ["start date", "start", "planned start", "begin"],
    "end": ["end date", "finish date", "finish", "end", "due date", "due", "planned finish"],
    "percent": ["% complete", "percent complete", "% done", "complete %", "pct complete", "completion", "complete"],
    "owner": ["assigned to", "owner", "responsible", "resource", "assignee", "resource names"],
    "status": ["status", "state"],
    "workstream": ["workstream", "work stream", "team", "track"],
}
NAME_JOIN = ", "  # run() switches to "; " when names themselves contain commas
DONE_WORDS = ("complete", "completed", "done", "closed")
DATE_FORMATS = ("%Y-%m-%d", "%m/%d/%Y", "%m/%d/%y", "%d-%b-%Y", "%d-%b-%y", "%d %b %Y", "%B %d, %Y",
                "%b %d, %Y", "%Y/%m/%d", "%Y-%m-%d %H:%M:%S", "%m/%d/%Y %H:%M")
DEFAULT_WORDING = {
    "greeting": "Hello {team},",
    "intro": "These tasks in the project plan need an update as of {date}.",
    "overdue_ask": "Please reply today with where each task stands and any blocker.",
    "in_progress_ask": "Please reply with the new percent complete and any risk to the end date.",
    "reply_line": "When you reply, give the row number for each task, for example: Row 123: 75%, "
                  "end date at risk because of a late delivery.",
    "sign_off": "Thank you,",
    "sender": "Project management team",
}


def text(value):
    if value is None:
        return ""
    if isinstance(value, float) and value == int(value):
        return str(int(value))
    return str(value).strip()


def norm(value):
    return re.sub(r"\s+", " ", text(value)).strip().lower()


def to_date(value):
    if value is None or value == "":
        return None
    if isinstance(value, datetime.datetime):
        return value.date()
    if isinstance(value, datetime.date):
        return value
    raw = text(value)
    for fmt in DATE_FORMATS:
        try:
            return datetime.datetime.strptime(raw, fmt).date()
        except ValueError:
            continue
    return "bad"


def to_percent(value, fraction=False):
    """Returns a number from 0 to 100, None when blank, or "bad".

    fraction is decided once for the whole column: True when the column holds 0 to 1 values.
    """
    if value is None or text(value) == "":
        return None
    if isinstance(value, bool):
        return "bad"
    if isinstance(value, (int, float)):
        return round(float(value) * (100 if fraction else 1), 1)
    raw = text(value)
    try:
        number = float(raw.replace("%", "").strip())
    except ValueError:
        return "bad"
    if fraction and "%" not in raw:
        number *= 100
    return round(number, 1)


def column_is_fraction(body, index):
    """True when the percent column holds 0 to 1 values (0.5 for 50%) rather than 0 to 100."""
    if index is None:
        return False
    numbers, percent_format = [], False
    for row in body:
        if index >= len(row["values"]):
            continue
        value = row["values"][index]
        if isinstance(value, bool) or value is None:
            continue
        if isinstance(value, (int, float)):
            numbers.append(float(value))
            if "%" in (row["formats"][index] or ""):
                percent_format = True
        elif "%" not in text(value):
            try:
                numbers.append(float(text(value)))
            except ValueError:
                pass
    return bool(numbers) and (percent_format or max(numbers) <= 1)


def show_date(value):
    return value.strftime("%d %b %Y") if isinstance(value, datetime.date) else ""


def show_percent(value):
    if value is None:
        return ""
    return ("%d%%" % value) if float(value) == int(value) else ("%.1f%%" % value)


# ------------------------------------------------------------------ reading the plan

def load_sheets(path):
    """Returns {sheet: [{"values": [...], "formats": [...], "outline": n, "indent": n}]}."""
    if path.lower().endswith(".csv"):
        with open(path, newline="", encoding="utf-8-sig") as fh:
            return {"csv": [{"values": row, "formats": [""] * len(row), "outline": 0, "indent": 0}
                            for row in csv.reader(fh)]}
    import openpyxl
    book = openpyxl.load_workbook(path, data_only=True)
    sheets = {}
    for ws in book.worksheets:
        rows = []
        for r, cells in enumerate(ws.iter_rows(), start=1):
            dim = ws.row_dimensions[r] if r in ws.row_dimensions else None
            indent = 0
            for cell in cells[:3]:
                if cell.value not in (None, ""):
                    indent = int(cell.alignment.indent or 0) if cell.alignment else 0
                    break
            rows.append({"values": [c.value for c in cells], "formats": [c.number_format for c in cells],
                         "outline": int(dim.outlineLevel or 0) if dim is not None else 0, "indent": indent})
        while rows and not any(text(v) for v in rows[-1]["values"]):
            rows.pop()
        sheets[ws.title] = rows
    return sheets


def find_header(rows):
    best, best_score = 0, -1
    for i, row in enumerate(rows[:30]):
        names = [norm(v) for v in row["values"]]
        score = sum(1 for words in SYNONYMS.values() if any(n in words for n in names))
        if score > best_score:
            best, best_score = i, score
    return best


def map_columns(headings, overrides):
    """Returns ({field: column index}, [notes])."""
    names = [norm(h) for h in headings]
    found, notes = {}, []
    for field, words in SYNONYMS.items():
        wanted = norm((overrides or {}).get(field))
        if wanted:
            if wanted in names:
                found[field] = names.index(wanted)
            else:
                notes.append("Column \"%s\" named for %s is not in the sheet." % ((overrides or {}).get(field), field))
            continue
        for word in words:
            if word in names:
                found[field] = names.index(word)
                break
    return found, notes


def pick_sheet(sheets, wanted):
    if wanted:
        match = [n for n in sheets if norm(n) == norm(wanted)]
        if not match:
            raise SystemExit("FIX: no sheet named \"%s\". Sheets: %s" % (wanted, ", ".join(sheets)))
        return match[0]
    best, best_score = None, -1
    for name, rows in sheets.items():
        if not rows:
            continue
        head = find_header(rows)
        score = len(map_columns(rows[head]["values"], None)[0]) * 10000 + len(rows)
        if score > best_score:
            best, best_score = name, score
    return best


def read_plan(path, sheet=None, header_row=None, overrides=None):
    sheets = load_sheets(path)
    name = pick_sheet(sheets, sheet)
    rows = sheets[name]
    head = (int(header_row) - 1) if header_row else find_header(rows)
    headings = [text(v) for v in rows[head]["values"]]
    cols, notes = map_columns(headings, overrides)
    body = rows[head + 1:]
    if any(r["outline"] for r in body):
        mode = "outline"
    elif any(r["indent"] for r in body):
        mode = "indent"
    else:
        mode = "none"
    fraction = column_is_fraction(body, cols.get("percent"))
    tasks = []
    for offset, row in enumerate(body, start=1):
        values = row["values"]

        def cell(field):
            i = cols.get(field)
            return values[i] if i is not None and i < len(values) else None

        if not any(text(v) for v in values):
            continue
        tasks.append({"row": offset, "name": text(cell("task")), "start": to_date(cell("start")),
                      "end": to_date(cell("end")), "percent": to_percent(cell("percent"), fraction),
                      "owner": text(cell("owner")), "status": text(cell("status")),
                      "ws_col": text(cell("workstream")),
                      "level": row["outline"] if mode == "outline" else (row["indent"] if mode == "indent" else 0)})
    stack = []
    for i, task in enumerate(tasks):
        while stack and stack[-1]["level"] >= task["level"]:
            stack.pop()
        task["ancestors"] = [a["name"] for a in stack]
        task["parent"] = mode != "none" and i + 1 < len(tasks) and tasks[i + 1]["level"] > task["level"]
        stack.append(task)
    return {"sheet": name, "header_row": head + 1, "headings": headings, "columns": cols, "notes": notes,
            "mode": mode, "tasks": tasks, "sheets": list(sheets), "fraction": fraction}


def inspect(path):
    plan = read_plan(path)
    print("SHEETS: %s" % ", ".join(plan["sheets"]))
    print("USING SHEET: %s | heading row: %d | rows: %d" % (plan["sheet"], plan["header_row"], len(plan["tasks"])))
    for field in SYNONYMS:
        i = plan["columns"].get(field)
        print("  %-10s %s" % (field + ":", plan["headings"][i] if i is not None else "NOT FOUND"))
    missing = [f for f in ("task", "start", "end", "percent", "owner") if f not in plan["columns"]]
    if missing:
        print("FIX: no column found for %s. Headings are: %s" % (", ".join(missing), " | ".join(plan["headings"])))
    how = {"outline": "kept, as grouped rows", "indent": "kept, as indented task names",
           "none": "NOT kept: every row is at one level"}[plan["mode"]]
    print("HIERARCHY: %s" % how)
    if plan["mode"] != "none":
        top = min(t["level"] for t in plan["tasks"])
        print("TOP SECTIONS (row, name, tasks beneath):")
        tops = [t for t in plan["tasks"] if t["level"] == top]
        for t in tops:
            under = len([x for x in plan["tasks"] if t["name"] in x["ancestors"] and not x["parent"]])
            print("  %d | %s | %d" % (t["row"], t["name"], under))
            for sub in [x for x in plan["tasks"] if x["ancestors"] == [t["name"]] and x["parent"]][:12]:
                print("      %d | %s" % (sub["row"], sub["name"]))
    if "workstream" in plan["columns"]:
        counts = {}
        for t in plan["tasks"]:
            counts[t["ws_col"]] = counts.get(t["ws_col"], 0) + 1
        print("VALUES IN THE WORKSTREAM COLUMN: %s" % "; ".join("%s (%d)" % (k or "(empty)", v)
                                                                 for k, v in counts.items()))
    print("PERCENT COLUMN HOLDS: %s" % ("0 to 1 values, read as 0% to 100%" if plan["fraction"]
                                        else "0 to 100 values"))
    owners = {}
    for t in plan["tasks"]:
        if t["owner"]:
            owners[t["owner"]] = owners.get(t["owner"], 0) + 1
    shown = sorted(owners.items(), key=lambda kv: -kv[1])[:60]
    print("OWNER VALUES (%d distinct): %s" % (len(owners), "; ".join("%s (%d)" % kv for kv in shown)))
    dates = [t["end"] for t in plan["tasks"] if isinstance(t["end"], datetime.date)]
    if dates:
        print("END DATES RUN FROM %s TO %s" % (show_date(min(dates)), show_date(max(dates))))
    return 0


# ------------------------------------------------------------------ the rules

def split_owners(raw, separator=None):
    if separator:
        parts = (raw or "").split(separator)
    else:
        parts = re.split(r"\s*(?:;|,|\n|/|&|\band\b)\s*", raw or "")
    return [p.strip() for p in parts if p.strip()]


def load_roster(cfg):
    """Returns {lower-case name: email}."""
    people = list(cfg.get("roster") or [])
    path = cfg.get("roster_file")
    if path:
        sheets = load_sheets(path)
        for rows in sheets.values():
            if not rows:
                continue
            head = None
            for i, row in enumerate(rows[:15]):
                names = [norm(v) for v in row["values"]]
                if any("mail" in n for n in names) and any("name" in n for n in names):
                    head = i
                    break
            if head is None:
                continue
            names = [norm(v) for v in rows[head]["values"]]
            ni = next(i for i, n in enumerate(names) if "name" in n)
            ei = next(i for i, n in enumerate(names) if "mail" in n)
            for row in rows[head + 1:]:
                v = row["values"]
                if ni < len(v) and ei < len(v) and text(v[ni]) and text(v[ei]):
                    people.append({"name": text(v[ni]), "email": text(v[ei])})
    return {norm(p.get("name")): text(p.get("email")) for p in people if text(p.get("name"))}


def classify(plan, cfg, as_of):
    workstreams = cfg.get("workstreams") or []
    if not workstreams:
        raise SystemExit("FIX: run-config.json has no \"workstreams\".")
    lookup = {}
    for ws in workstreams:
        for section in [ws.get("name")] + list(ws.get("sections") or []):
            lookup[norm(section)] = ws["name"]
    only = [norm(x) for x in (cfg.get("only") or [])]
    result = {ws["name"]: {"overdue": [], "progress": [], "members": list(ws.get("members") or []),
                           "sections": set()}
              for ws in workstreams if not only or norm(ws["name"]) in only}
    by_member = {}
    for ws in workstreams:
        for person in ws.get("members") or []:
            by_member.setdefault(norm(person), ws["name"])
    separator = cfg.get("owner_separator")
    exceptions, other = [], {}
    matched_sections = set()
    # A plan often has one top row naming the whole project: look beneath it for section names.
    single_root = len([t for t in plan["tasks"] if not t["ancestors"]]) == 1
    for task in plan["tasks"]:
        ws_name = lookup.get(norm(task["ws_col"])) if task["ws_col"] else None
        section = task["ws_col"]
        if not ws_name:
            for name in task["ancestors"] + [task["name"]]:
                if norm(name) in lookup:
                    ws_name, section = lookup[norm(name)], name
                    break
        owners = split_owners(task["owner"], separator)
        if ws_name:
            matched_sections.add(norm(section))
        else:
            # No section or column value matched: fall back to the people listed for a workstream.
            for owner in owners:
                if norm(owner) in by_member:
                    ws_name, section = by_member[norm(owner)], ""
                    break
        if task["parent"]:
            # A summary row is not a task, but the person named on it (the lead) gets the message.
            if ws_name in result:
                for owner in owners:
                    if norm(owner) not in [norm(m) for m in result[ws_name]["members"]]:
                        result[ws_name]["members"].append(owner)
            continue
        task["section"] = (task["ancestors"][-1] if task["ancestors"] else section) or ""
        problems = []
        pct = task["percent"]
        if pct == "bad":
            problems.append("Percent complete could not be read; treated as not complete")
            pct = None
        if pct is not None and not plan.get("fraction") and 0 < pct < 1:
            problems.append("Percent complete is %s in a column of 0 to 100 values; check it was not meant as %d%%"
                            % (show_percent(pct), round(pct * 100)))
        done_word = norm(task["status"]) in DONE_WORDS
        if pct is None and not done_word and task["percent"] != "bad":
            problems.append("Percent complete is blank; treated as 0%")
        if pct is None and done_word:
            problems.append("Percent complete is blank but status says complete; treated as complete")
        if pct is not None and pct < 100 and done_word:
            problems.append("Status says complete but percent complete is under 100%; treated as not complete")
        complete = (pct is not None and pct >= 100) or (pct is None and done_word)
        for field, label in (("start", "Start date"), ("end", "End date")):
            if task[field] == "bad":
                problems.append("%s could not be read as a date" % label)
                task[field] = None
        bucket = None
        if not complete:
            start, end = task["start"], task["end"]
            if end is not None and end < as_of:
                bucket = "overdue"
            elif start is not None and start <= as_of:
                bucket = "progress"
            if end is None:
                problems.append("No end date" + ("; listed as in progress" if bucket else "; cannot be checked"))
            if start is None and bucket is None and end is not None:
                problems.append("No start date; not listed because the end date has not passed")
            if bucket and not owners:
                problems.append("No owner; the workstream is asked instead")
            if len(owners) > 1 and bucket:
                problems.append("More than one owner: %s" % NAME_JOIN.join(owners))
            if start is not None and end is not None and end < start:
                problems.append("End date is before the start date")
        task["pct"] = 0.0 if (pct is None and not complete) else pct
        task["owners"] = owners
        task["bucket"] = bucket
        if ws_name in result:
            entry = result[ws_name]
            entry["sections"].add(section or "")
            for owner in owners:
                if norm(owner) not in [norm(m) for m in entry["members"]]:
                    entry["members"].append(owner)
            if bucket:
                entry[bucket].append(task)
        elif not ws_name and bucket:
            chain = task["ancestors"][1:] if single_root and len(task["ancestors"]) > 1 else task["ancestors"]
            top = chain[0] if chain else (task["ws_col"] or "(no section)")
            counts = other.setdefault(top, {"overdue": 0, "progress": 0})
            counts[bucket] += 1
        if problems and (ws_name in result or (not ws_name and bucket)) and not complete:
            exceptions.append([task["row"], task["name"], ws_name or "Not in a listed workstream",
                               task["owner"], "; ".join(problems)])
        elif problems and complete and ws_name in result:
            exceptions.append([task["row"], task["name"], ws_name, task["owner"], "; ".join(problems)])
    for ws in workstreams:
        if ws["name"] not in result:
            continue
        for section in [ws.get("name")] + list(ws.get("sections") or []):
            if ((ws.get("sections") or ws.get("members")) and norm(section) == norm(ws["name"])
                    and norm(section) not in matched_sections):
                continue
            if norm(section) not in matched_sections:
                exceptions.append(["", section, ws["name"], "",
                                   "No section or workstream value with this name was found in the plan"])
    for entry in result.values():
        entry["overdue"].sort(key=lambda t: (t["end"], t["row"]))
        entry["progress"].sort(key=lambda t: (t["end"] or datetime.date.max, t["row"]))
    return result, exceptions, other


# ------------------------------------------------------------------ outputs

def due_text(task, as_of):
    if task["end"] is None:
        return "No end date"
    days = (task["end"] - as_of).days
    if days < 0:
        return "%d day%s late" % (-days, "" if days == -1 else "s")
    if days == 0:
        return "Due today"
    return "Due in %d day%s" % (days, "" if days == 1 else "s")


def task_row(task, as_of):
    return [task["row"], task["name"], task["section"], NAME_JOIN.join(task["owners"]) or "Unassigned",
            show_date(task["start"]), show_date(task["end"]), show_percent(task["pct"]), due_text(task, as_of)]


TASK_COLUMNS = ["Row", "Task", "Section", "Owner", "Start", "End", "Complete", "Due"]


def message_parts(name, entry, as_of, wording, roster, cc):
    date = as_of.strftime("%d %B %Y").lstrip("0")
    emails, missing = [], []
    for member in entry["members"]:
        address = member if "@" in member else roster.get(norm(member), "")
        if address:
            emails.append(address)
        else:
            missing.append(member)
    subject = "Plan update needed: %s, %d overdue, %d in progress (%s)" % (
        name, len(entry["overdue"]), len(entry["progress"]), as_of.strftime("%d %b %Y").lstrip("0"))
    fill = {"workstream": name, "date": date,
                "team": name if name.lower().endswith("team") else name + " team"}
    lines = [wording["greeting"].format(**fill), "", wording["intro"].format(**fill), ""]
    for key, title, ask in (("overdue", "OVERDUE", wording["overdue_ask"]),
                            ("progress", "IN PROGRESS", wording["in_progress_ask"])):
        if not entry[key]:
            continue
        lines += ["%s (%d). %s" % (title, len(entry[key]), ask)]
        for t in entry[key]:
            lines.append("- Row %s: %s | %s | end %s | %s | %s" % (
                t["row"], t["name"], NAME_JOIN.join(t["owners"]) or "Unassigned", show_date(t["end"]) or "not set",
                show_percent(t["pct"]), due_text(t, as_of)))
        lines.append("")
    lines += [wording["reply_line"], "", wording["sign_off"], wording["sender"]]
    chat = "%s plan update, %s: %d overdue, %d in progress. " % (name, date, len(entry["overdue"]),
                                                              len(entry["progress"]))
    if entry["overdue"]:
        chat += "Overdue rows: %s. " % ", ".join(str(t["row"]) for t in entry["overdue"][:30])
    chat += "Details are in today's email. Please reply with the row number, the new percent and any blocker."
    return {"subject": subject, "to_names": entry["members"], "to_emails": emails, "missing": missing,
            "cc": cc, "body": "\n".join(lines), "chat": chat}


def messages_html(order, result, messages, as_of, wording, style, plan_label):
    esc = html.escape
    accent, band, rule, ink = "#" + style["accent"], "#" + style["band"], "#" + style["rule"], "#" + style["text"]
    font = "font-family:%s,Arial,sans-serif" % style["font_body"]
    cell = "padding:5px 8px;border:1px solid %s;font-size:13px;%s;color:%s;vertical-align:top" % (rule, font, ink)
    out = ["<!DOCTYPE html><html><head><meta charset=\"utf-8\"><title>Plan alert messages %s</title></head>"
           "<body style=\"%s;color:%s;max-width:900px;margin:24px auto;padding:0 16px\">" % (as_of.isoformat(), font, ink),
           "<h1 style=\"color:%s;font-size:24px\">Plan alert messages, %s</h1>" % (accent, esc(show_date(as_of))),
           "<p style=\"font-size:13px\">Plan export: %s. One message per workstream. Copy from the greeting to the "
           "sign-off into a new email, add the subject and the recipients shown above it, and send. Nothing has "
           "been sent.</p>" % esc(plan_label)]
    date = as_of.strftime("%d %B %Y").lstrip("0")
    for name in order:
        entry, msg = result[name], messages[name]
        out.append("<hr style=\"border:0;border-top:2px solid %s;margin:28px 0 12px\">" % accent)
        out.append("<h2 style=\"color:%s;font-size:19px;margin:0 0 8px\">%s</h2>" % (accent, esc(name)))
        if not entry["overdue"] and not entry["progress"]:
            out.append("<p style=\"font-size:13px\">No overdue or in-progress tasks. No message is needed.</p>")
            continue
        head = [("Subject", msg["subject"]), ("To", "; ".join(msg["to_emails"]) or "(no addresses supplied)"),
                ("To, by name", NAME_JOIN.join(msg["to_names"]) or "(no owners named in the plan)"),
                ("Cc", "; ".join(msg["cc"]) or "(project management team: not supplied)")]
        if msg["missing"] and msg["to_emails"]:
            head.append(("No address for", NAME_JOIN.join(msg["missing"])))
        out.append("<table style=\"border-collapse:collapse;margin-bottom:12px\">")
        for label, value in head:
            out.append("<tr><td style=\"%s;background:%s;font-weight:bold\">%s</td><td style=\"%s\">%s</td></tr>"
                       % (cell, band, esc(label), cell, esc(value)))
        out.append("</table>")
        out.append("<div style=\"border:1px solid %s;padding:16px;font-size:14px\">" % rule)
        body_start = len(out)
        fill = {"workstream": name, "date": date,
                "team": name if name.lower().endswith("team") else name + " team"}
        out.append("<p>%s</p><p>%s</p>" % (esc(wording["greeting"].format(**fill)),
                                              esc(wording["intro"].format(**fill))))
        for key, title, ask, colour in (("overdue", "Overdue", wording["overdue_ask"], "#B42318"),
                                        ("progress", "In progress", wording["in_progress_ask"], accent)):
            if not entry[key]:
                continue
            out.append("<p style=\"margin:14px 0 6px\"><b style=\"color:%s\">%s (%d).</b> %s</p>"
                       % (colour, title, len(entry[key]), esc(ask)))
            out.append("<table style=\"border-collapse:collapse;width:100%\"><tr>")
            for col in ("Row", "Task", "Owner", "End", "Complete", "Due"):
                out.append("<th style=\"%s;background:%s;color:#FFFFFF;text-align:left\">%s</th>" % (cell, colour, col))
            out.append("</tr>")
            for t in entry[key]:
                values = [t["row"], t["name"], NAME_JOIN.join(t["owners"]) or "Unassigned",
                          show_date(t["end"]) or "Not set", show_percent(t["pct"]), due_text(t, as_of)]
                out.append("<tr>" + "".join("<td style=\"%s\">%s</td>" % (cell, esc(text(v))) for v in values)
                           + "</tr>")
            out.append("</table>")
        out.append("<p style=\"margin-top:14px\">%s</p><p>%s<br>%s</p></div>" % (
            esc(wording["reply_line"]), esc(wording["sign_off"]), esc(wording["sender"])))
        # The same message as a stand-alone email body, for the send list.
        msg["html"] = ("<div style=\"%s;font-size:14px;color:%s;max-width:820px\">" % (font, ink)
                       + "".join(out[body_start:]))
        out.append("<p style=\"font-size:13px;margin-top:12px\"><b>Short version for a Teams chat:</b><br>%s</p>"
                   % esc(msg["chat"]))
    out.append("</body></html>")
    return "\n".join(out)


def run(config_path):
    with open(config_path, encoding="utf-8-sig") as fh:
        cfg = json.load(fh)
    if not cfg.get("plan_file"):
        raise SystemExit("FIX: run-config.json has no \"plan_file\".")
    as_of = to_date(cfg.get("as_of")) if cfg.get("as_of") else datetime.date.today()
    if as_of in (None, "bad"):
        raise SystemExit("FIX: \"as_of\" must be a date such as 2026-01-31.")
    plan = read_plan(cfg["plan_file"], cfg.get("sheet"), cfg.get("header_row"), cfg.get("columns"))
    missing = [f for f in ("task", "start", "end", "percent", "owner") if f not in plan["columns"]]
    if missing or plan["notes"]:
        for note in plan["notes"]:
            print("FIX: %s" % note)
        if missing:
            print("FIX: no column found for %s. Name it under \"columns\" in run-config.json. Headings are: %s"
                  % (", ".join(missing), " | ".join(plan["headings"])))
        print("NOTHING WRITTEN")
        return 1
    listed_people = any(ws.get("members") for ws in cfg.get("workstreams") or [])
    if plan["mode"] == "none" and "workstream" not in plan["columns"] and not listed_people:
        print("FIX: the export has no task hierarchy and no workstream column, so tasks cannot be put into "
              "workstreams. Name the column that holds the workstream under \"columns\": {\"workstream\": ...}, "
              "or list the people in each workstream under \"members\".")
        print("NOTHING WRITTEN")
        return 1
    global NAME_JOIN
    NAME_JOIN = "; " if cfg.get("owner_separator") else ", "
    result, exceptions, other = classify(plan, cfg, as_of)
    roster = load_roster(cfg)
    wording = dict(DEFAULT_WORDING)
    wording.update(cfg.get("wording") or {})
    cc = [text(x) for x in (cfg.get("cc") or [])]
    order = list(result)
    messages = {name: message_parts(name, result[name], as_of, wording, roster, cc) for name in order}
    style = rd.load_style()
    plan_label = text(cfg.get("plan_label")) or os.path.basename(cfg["plan_file"])
    stem = "plan-alerts-%s" % as_of.isoformat()
    total_over = sum(len(result[n]["overdue"]) for n in order)
    total_prog = sum(len(result[n]["progress"]) for n in order)

    meta = {"Plan export": plan_label, "Export saved": text(cfg.get("plan_saved")),
            "As of": show_date(as_of), "Sheet": plan["sheet"], "Rows read": len(plan["tasks"]),
            "Status": "Prepared for project manager review. Nothing has been sent."}
    by_ws = [[n, len(result[n]["overdue"]), len(result[n]["progress"]), len(result[n]["members"]),
              len(messages[n]["missing"])] for n in order]
    ws_columns = ["Workstream", "Overdue", "In progress", "People", "People with no address"]
    send_columns = ["Workstream", "Send", "To (addresses)", "To (names)", "No address for", "Cc", "Subject",
                    "Overdue", "In progress", "Message", "Chat message"]
    send_rows = []
    for n in order:
        m, e = messages[n], result[n]
        needed = bool(e["overdue"] or e["progress"])
        send_rows.append([n, "Yes" if needed else "No message needed", "; ".join(m["to_emails"]),
                          NAME_JOIN.join(m["to_names"]), NAME_JOIN.join(m["missing"]), "; ".join(m["cc"]),
                          m["subject"] if needed else "", len(e["overdue"]), len(e["progress"]),
                          m["body"] if needed else "", m["chat"] if needed else ""])
    rules_text = ("Overdue: under 100%% complete and the end date is before %s. In progress: under 100%% complete, "
                  "the start date is on or before %s, and not overdue. A task is listed once. Summary rows that "
                  "have tasks beneath them are not listed. Row numbers count from the first row under the "
                  "headings of the export.") % (show_date(as_of), show_date(as_of))
    tables = []
    for n in order:
        rows = ([["Overdue"] + task_row(t, as_of) for t in result[n]["overdue"]]
                + [["In progress"] + task_row(t, as_of) for t in result[n]["progress"]])
        tables.append({"type": "table", "title": n, "columns": ["Bucket"] + TASK_COLUMNS,
                       "rows": rows or [["None", "", "No overdue or in-progress tasks", "", "", "", "", "", ""]]})
    tables.append({"type": "table", "title": "Send list", "columns": send_columns, "rows": send_rows})
    tables.append({"type": "table", "title": "Exceptions",
                   "columns": ["Row", "Task or section", "Workstream", "Owner", "What to check"],
                   "rows": exceptions or [["", "None", "", "", ""]]})
    if other:
        tables.append({"type": "table", "title": "Other sections",
                       "columns": ["Section not in a listed workstream", "Overdue", "In progress"],
                       "rows": [[k, v["overdue"], v["progress"]] for k, v in other.items()]})
    workbook = {"title": "Project Plan Alerts: %s" % show_date(as_of), "subtitle": "Daily alert pack",
                "meta": meta, "sections": [
                    {"heading": "Summary", "blocks": [
                        {"type": "key_value", "columns": ["Measure", "Count"],
                         "items": [["Overdue tasks", total_over], ["In-progress tasks", total_prog],
                                   ["Messages to send", len([r for r in send_rows if r[1] == "Yes"])],
                                   ["Rows to check (Exceptions sheet)", len(exceptions)]]},
                        {"type": "paragraph", "text": rules_text}]},
                    {"heading": "Sheets", "blocks": tables}]}
    report = [{"heading": "Summary", "blocks": [
        {"type": "paragraph",
         "text": "%d overdue and %d in-progress tasks were found across %d workstream%s in %d plan rows."
                 % (total_over, total_prog, len(order), "" if len(order) == 1 else "s", len(plan["tasks"]))},
        {"type": "table", "columns": ws_columns, "rows": by_ws},
        {"type": "callout", "label": "Nothing has been sent", "tone": "warn",
         "text": "The messages are in the messages file and the Send list sheet. Review them, then send one "
                 "message per workstream and copy the project management team."},
        {"type": "paragraph", "text": rules_text}]}]
    for n in order:
        e = result[n]
        blocks = [{"type": "paragraph",
                   "text": "People with a task in this workstream: %s." % (NAME_JOIN.join(e["members"]) or "none named")}]
        for key, title in (("overdue", "Overdue"), ("progress", "In progress")):
            shown = e[key][:25]
            if not e[key]:
                blocks.append({"type": "paragraph", "text": "%s: none." % title})
                continue
            blocks.append({"type": "table", "title": "%s (%d)" % (title, len(e[key])),
                           "columns": ["Row", "Task", "Owner", "End", "Complete", "Due"],
                           "rows": [[t["row"], t["name"], NAME_JOIN.join(t["owners"]) or "Unassigned",
                                     show_date(t["end"]) or "Not set", show_percent(t["pct"]),
                                     due_text(t, as_of)] for t in shown]})
            if len(e[key]) > len(shown):
                blocks.append({"type": "paragraph",
                               "text": "The first 25 are shown. All %d are in the workbook." % len(e[key])})
        report.append({"heading": n, "blocks": blocks})
    if exceptions:
        report.append({"heading": "Rows to check in the plan", "blocks": [
            {"type": "paragraph", "text": "These rows could not be checked cleanly. Each says how it was treated."},
            {"type": "table", "columns": ["Row", "Task or section", "Workstream", "What to check"],
             "rows": [[x[0], x[1], x[2], x[4]] for x in exceptions[:40]]}] + (
            [{"type": "paragraph", "text": "The first 40 are shown. All %d are in the workbook." % len(exceptions)}]
            if len(exceptions) > 40 else [])})
    if other:
        report.append({"heading": "Sections outside the listed workstreams", "blocks": [
            {"type": "paragraph", "text": "These sections have overdue or in-progress tasks but belong to no "
                                          "workstream in this run, so no message was prepared for them."},
            {"type": "table", "columns": ["Section", "Overdue", "In progress"],
             "rows": [[k, v["overdue"], v["progress"]] for k, v in other.items()]}]})
    review = {"title": "Project Plan Alerts: %s" % show_date(as_of), "subtitle": "Summary for the project "
              "management team", "meta": meta, "sections": report}

    for name, content in (("alerts-workbook.json", workbook), ("alerts-report.json", review)):
        with open(name, "w", encoding="utf-8") as fh:
            json.dump(content, fh, indent=1, ensure_ascii=False)
    out = []
    book = rd.load_content("alerts-workbook.json")
    try:
        rd.render_xlsx(book, stem + ".xlsx", style)
        out.append(stem + ".xlsx")
    except ImportError as err:
        rd.render_html(book, stem + ".html", style)
        out.append(stem + ".html")
        print("FALLBACK: %s is not available, so the workbook was written as HTML." % err.name)
    page = messages_html(order, result, messages, as_of, wording, style, plan_label)
    with open(stem + "-messages.html", "w", encoding="utf-8") as fh:
        fh.write(page)
    out.append(stem + "-messages.html")
    entries = []
    for n in order:
        m, e = messages[n], result[n]
        needed = bool(e["overdue"] or e["progress"])
        entries.append({"workstream": n, "send": needed, "can_send": bool(needed and m["to_emails"]),
                        "to": "; ".join(m["to_emails"]), "cc": "; ".join(m["cc"]),
                        "to_names": NAME_JOIN.join(m["to_names"]), "no_address_for": NAME_JOIN.join(m["missing"]),
                        "subject": m["subject"] if needed else "", "overdue": len(e["overdue"]),
                        "in_progress": len(e["progress"]), "body_html": m.get("html", ""),
                        "body_text": m["body"] if needed else "", "chat_message": m["chat"] if needed else ""})
    with open(stem + "-send-list.json", "w", encoding="ascii", newline="\n") as fh:
        json.dump({"as_of": as_of.isoformat(), "plan_export": plan_label, "message_count":
                   len([x for x in entries if x["send"]]), "messages": entries}, fh, indent=1, ensure_ascii=True)
    out.append(stem + "-send-list.json")
    doc = rd.load_content("alerts-report.json")
    try:
        rd.render_docx(doc, stem + "-summary.docx", style)
        out.append(stem + "-summary.docx")
    except ImportError as err:
        rd.render_html(doc, stem + "-summary.html", style)
        out.append(stem + "-summary.html")
        print("FALLBACK: %s is not available, so the summary was written as HTML." % err.name)
    for name in ("alerts-workbook.json", "alerts-report.json"):
        if os.path.exists(name):
            os.remove(name)
    print("AS OF: %s | sheet: %s | rows read: %d | hierarchy: %s" % (as_of.isoformat(), plan["sheet"],
                                                                     len(plan["tasks"]), plan["mode"]))
    for n in order:
        print("WORKSTREAM: %s | overdue: %d | in progress: %d | people: %d | no address: %d"
              % (n, len(result[n]["overdue"]), len(result[n]["progress"]), len(result[n]["members"]),
                 len(messages[n]["missing"])))
    print("EXCEPTIONS: %d" % len(exceptions))
    if other:
        print("OTHER SECTIONS WITH FLAGGED TASKS: %s" % "; ".join(other))
    for path in out:
        print("WROTE: %s" % path)
    return 0


def main(argv):
    if len(argv) == 3 and argv[1] == "inspect":
        return inspect(argv[2])
    if len(argv) == 3 and argv[1] == "run":
        return run(argv[2])
    raise SystemExit(__doc__)


if __name__ == "__main__":
    sys.exit(main(sys.argv))
