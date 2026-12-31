"""Match replies to the project plan alerts against the plan export and build the list of proposed updates.

Usage:
  python scripts/build_updates.py inspect <plan.xlsx or .csv>
      Lists the sheet, the heading row and the columns it would use.
  python scripts/build_updates.py replies intake-config.json
      Prints each reply as the sender wrote it, with any quoted copy of the alert removed.
  python scripts/build_updates.py run intake-config.json
      Checks every item in reply-items.json against the replies and the plan and writes:
        plan-updates-<date>.xlsx           proposed updates, items to check, not matched, no reply
        plan-updates-<date>-summary.docx   the summary for the project management team
The layout of intake-config.json and reply-items.json is in references/.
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
DATE_FORMATS = ("%Y-%m-%d", "%m/%d/%Y", "%m/%d/%y", "%d-%b-%Y", "%d-%b-%y", "%d %b %Y", "%B %d, %Y",
                "%b %d, %Y", "%Y/%m/%d", "%Y-%m-%d %H:%M:%S", "%m/%d/%Y %H:%M")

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
    for field in ("task", "start", "end", "percent", "owner"):
        i = plan["columns"].get(field)
        print("  %-10s %s" % (field + ":", plan["headings"][i] if i is not None else "NOT FOUND"))
    missing = [f for f in ("task", "start", "end", "percent", "owner") if f not in plan["columns"]]
    if missing:
        print("FIX: no column found for %s. Headings are: %s" % (", ".join(missing), " | ".join(plan["headings"])))
    print("PERCENT COLUMN HOLDS: %s" % ("0 to 1 values, read as 0% to 100%" if plan["fraction"]
                                        else "0 to 100 values"))
    return 0


def split_owners(raw, separator=None):
    if separator:
        parts = (raw or "").split(separator)
    else:
        parts = re.split(r"\s*(?:;|,|\n|/|&|\band\b)\s*", raw or "")
    return [p.strip() for p in parts if p.strip()]


def load_roster(cfg):
    """Returns {lower-case email: name}."""
    people = list(cfg.get("roster") or [])
    path = cfg.get("roster_file")
    if path:
        for rows in load_sheets(path).values():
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
    return {norm(p.get("email")): text(p.get("name")) for p in people if text(p.get("email"))}


# ------------------------------------------------------------------ reading the replies

HEADER_LINE = re.compile(r"^(from|sent|date|to|cc|subject)\s*:\s*(.*)$", re.I)
CUT_LINES = [re.compile(p, re.I) for p in (
    r"^\s*-{2,}\s*original message\s*-{2,}",
    r"^\s*-{2,}\s*forwarded message\s*-{2,}",
    r"^\s*on .{0,200}\bwrote:\s*$",
    r"^\s*from:\s*\S",
    r"^\s*sent:\s*\S",
    r"^\s*_{5,}\s*$",
    r"these tasks in the project plan need an update",
    r"^\s*(subject:\s*)?(re:\s*)*plan update needed:",
)]
ALERT_WORDING = re.compile(
    r"^(hello\b|hi\b|these tasks in the project plan|overdue \(\d+\)|in progress \(\d+\)|when you reply|"
    r"thank you|thanks|project management team|please reply|(re:\s*)*plan update needed|row\s*$)", re.I)
ALERT_LINE = re.compile(r"^\s*-?\s*row\s+\d+\s*:.*\|.*\|.*\|", re.I)
RECEIVED_FORMATS = ("%Y-%m-%d %H:%M", "%Y-%m-%d %H:%M:%S", "%Y-%m-%dT%H:%M", "%Y-%m-%dT%H:%M:%S",
                    "%d %b %Y %H:%M", "%d %B %Y %H:%M", "%m/%d/%Y %H:%M", "%m/%d/%Y %I:%M %p",
                    "%A, %B %d, %Y %I:%M %p", "%a, %d %b %Y %H:%M:%S", "%Y-%m-%d", "%d %b %Y", "%m/%d/%Y")
STOP_WORDS = set("a an and are as at be been by done for from has have i in is it its of on or our row set task "
                 "that the this to up was we will with still now not percent complete end date".split())


def html_to_text(raw):
    raw = re.sub(r"(?is)<(script|style)[^>]*>.*?</\1>", " ", raw)
    raw = re.sub(r"(?i)<br\s*/?>|</p>|</div>|</tr>|</li>|</h\d>", "\n", raw)
    raw = re.sub(r"(?i)</t[dh]>", " | ", raw)
    return html.unescape(re.sub(r"<[^>]+>", "", raw))


def split_sender(raw):
    """"Name <a@b>" -> (name, address)."""
    raw = text(raw).strip().strip("\"")
    found = re.search(r"[\w.+'-]+@[\w.-]+\.\w+", raw)
    address = found.group(0) if found else ""
    name = re.sub(r"[<\[(]?%s[>\])]?" % re.escape(address), "", raw).strip(" \"'<>;,") if address else raw
    return name, address


def parse_received(raw):
    raw = re.sub(r"\s+", " ", text(raw)).strip()
    cleaned = re.sub(r"\s*(?:[+-]\d{4}|GMT|UTC|[A-Z]{2,4})\s*(?:\([A-Z]+\))?$", "", raw)
    for candidate in (raw, cleaned):
        for fmt in RECEIVED_FORMATS:
            try:
                return datetime.datetime.strptime(candidate, fmt)
            except ValueError:
                continue
    return None


def strip_history(body):
    """Returns (lines the sender wrote, number of lines dropped as quoted history)."""
    lines = body.replace("\r\n", "\n").replace("\r", "\n").split("\n")
    kept, cut_at = [], len(lines)
    for i, line in enumerate(lines):
        if any(p.search(line) for p in CUT_LINES):
            cut_at = i
            break
        if ALERT_LINE.search(line) or line.lstrip().startswith(">"):
            continue
        kept.append(line.rstrip())
    while kept and not kept[-1].strip():
        kept.pop()
    while kept and not kept[0].strip():
        kept.pop(0)
    dropped = len([x for x in lines if x.strip()]) - len([x for x in kept if x.strip()])
    # Lines below the cut that are not part of the alert: the sender may have typed answers inside it.
    inline = 0
    for line in lines[cut_at:]:
        bare = line.strip().lstrip(">").strip()
        if (not bare or HEADER_LINE.match(bare) or ALERT_LINE.search(bare) or ALERT_WORDING.search(bare)
                or any(p.search(bare) for p in CUT_LINES)):
            continue
        inline += 1
    return kept, dropped, inline


def read_reply(path):
    """Returns {"id", "from_name", "from_address", "received", "when", "lines", "dropped"}."""
    name = os.path.basename(path)
    sender = received = ""
    if path.lower().endswith(".eml"):
        import email
        from email import policy
        with open(path, "rb") as fh:
            msg = email.message_from_binary_file(fh, policy=policy.default)
        sender, received = text(msg.get("From")), text(msg.get("Date"))
        part = msg.get_body(preferencelist=("plain", "html"))
        body = part.get_content() if part is not None else ""
        if part is not None and part.get_content_type() == "text/html":
            body = html_to_text(body)
    else:
        with open(path, encoding="utf-8-sig", errors="replace") as fh:
            raw = fh.read()
        if path.lower().endswith((".html", ".htm")):
            raw = html_to_text(raw)
        lines = raw.replace("\r\n", "\n").split("\n")
        start = 0
        while start < len(lines) and not lines[start].strip():
            start += 1
        i = start
        while i < len(lines):
            found = HEADER_LINE.match(lines[i].strip())
            if not found:
                break
            key, value = found.group(1).lower(), found.group(2).strip()
            if key == "from":
                sender = value
            elif key in ("sent", "date"):
                received = value
            i += 1
        body = "\n".join(lines[i:] if i > start else lines)
    from_name, from_address = split_sender(sender)
    kept, dropped, inline = strip_history(body)
    when = parse_received(received)
    if when is not None:
        received = when.strftime("%d %b %Y %H:%M") if (when.hour or when.minute) else when.strftime("%d %b %Y")
    return {"id": name, "from_name": from_name, "from_address": from_address, "received": received,
            "when": when, "lines": kept, "dropped": dropped, "inline": inline}


def reply_paths(cfg):
    paths = [text(p) for p in (cfg.get("replies") or [])]
    folder = cfg.get("replies_folder")
    if folder:
        for entry in sorted(os.listdir(folder)):
            if entry.lower().endswith((".eml", ".txt", ".html", ".htm")):
                paths.append(os.path.join(folder, entry))
    missing = [p for p in paths if not os.path.exists(p)]
    if missing:
        raise SystemExit("FIX: reply file not found: %s" % ", ".join(missing))
    if not paths:
        raise SystemExit("FIX: intake-config.json names no replies. List the files under \"replies\" or name a "
                         "\"replies_folder\".")
    names = [os.path.basename(p) for p in paths]
    twice = sorted({n for n in names if names.count(n) > 1})
    if twice:
        raise SystemExit("FIX: two reply files share the name %s. Rename one." % ", ".join(twice))
    return paths


def load_config(path):
    with open(path, encoding="utf-8-sig") as fh:
        return json.load(fh)


def show_replies(config_path):
    cfg = load_config(config_path)
    replies = [read_reply(p) for p in reply_paths(cfg)]
    print("REPLIES: %d" % len(replies))
    for r in replies:
        print("")
        print("REPLY: %s | from: %s | received: %s | quoted history removed: %d line%s" % (
            r["id"], (r["from_name"] or r["from_address"] or "NOT GIVEN"), r["received"] or "NOT GIVEN",
            r["dropped"], "" if r["dropped"] == 1 else "s"))
        if not any(x.strip() for x in r["lines"]):
            print("  (no new text: the sender wrote nothing above the quoted alert)")
        for line in r["lines"]:
            print("  | %s" % line)
        if r["inline"]:
            print("  LOOK: %d line%s below the sender's text are not part of the alert. The sender may have typed "
                  "answers inside the quoted alert. Tell the user and ask them to paste those answers."
                  % (r["inline"], "" if r["inline"] == 1 else "s"))
    print("")
    print("Write reply-items.json from the lines after \"|\" only. See references/reply-items.md.")
    return 0


# ------------------------------------------------------------------ matching

PLAIN = {"\u2018": "'", "\u2019": "'", "\u201a": "'", "\u201c": "\"", "\u201d": "\"", "\u2013": "-",
         "\u2014": "-", "\u2212": "-", "\u2026": "...", "\u00a0": " ", "\u200b": "", "\ufeff": ""}


def squash(value):
    """Lower case, single spaces, plain quotes and dashes: so a retyped quote still matches the reply."""
    raw = text(value)
    for fancy, plain in PLAIN.items():
        raw = raw.replace(fancy, plain)
    return re.sub(r"\s+", " ", raw).strip().lower()


def words(value):
    return {w for w in re.findall(r"[a-z0-9]+", text(value).lower()) if w not in STOP_WORDS and len(w) > 2}


def has_number(number, where):
    if float(number) == int(float(number)):
        shown = str(int(float(number)))
    else:
        shown = ("%s" % float(number)).rstrip("0").rstrip(".")
    return re.search(r"(?<![\d.])%s(?![\d])" % re.escape(shown), where) is not None


def load_alerts(path):
    """Reads the alert workbook. Returns {row: {"ws", "bucket", "task", "owner", "end", "pct"}}."""
    alerted = {}
    for sheet, rows in load_sheets(path).items():
        head = None
        for i, row in enumerate(rows[:40]):
            names = [norm(v) for v in row["values"]]
            if "bucket" in names and "row" in names and "task" in names:
                head = i
                break
        if head is None:
            continue
        names = [norm(v) for v in rows[head]["values"]]
        at = {n: names.index(n) for n in ("bucket", "row", "task", "owner", "end", "complete") if n in names}
        for row in rows[head + 1:]:
            v = row["values"]

            def cell(key):
                return v[at[key]] if key in at and at[key] < len(v) else None

            try:
                number = int(float(text(cell("row"))))
            except ValueError:
                continue
            alerted[number] = {"ws": sheet, "bucket": text(cell("bucket")), "task": text(cell("task")),
                               "owner": text(cell("owner")), "end": text(cell("end")),
                               "pct": text(cell("complete"))}
    return alerted


def possible_rows(item, reply, tasks, alerted, separator):
    hint = words(item.get("task")) | words(item.get("quote"))
    sender = norm(reply["from_name"])
    scored = []
    for t in tasks:
        if t["parent"] or (alerted and t["row"] not in alerted):
            continue
        overlap = len(hint & words(t["name"]))
        if not overlap:
            continue
        mine = sender and sender in [norm(o) for o in split_owners(t["owner"], separator)]
        scored.append((overlap * 2 + (1 if mine else 0), -t["row"], t))
    scored.sort(reverse=True)
    return "; ".join("Row %d: %s (%s)" % (t["row"], t["name"], t["owner"] or "Unassigned")
                     for _, _, t in scored[:3])


def run(config_path):
    cfg = load_config(config_path)
    if not cfg.get("plan_file"):
        raise SystemExit("FIX: intake-config.json has no \"plan_file\".")
    as_of = to_date(cfg.get("as_of")) if cfg.get("as_of") else datetime.date.today()
    if as_of in (None, "bad"):
        raise SystemExit("FIX: \"as_of\" must be a date such as 2026-01-31.")
    plan = read_plan(cfg["plan_file"], cfg.get("sheet"), cfg.get("header_row"), cfg.get("columns"))
    missing = [f for f in ("task", "start", "end", "percent", "owner") if f not in plan["columns"]]
    if missing or plan["notes"]:
        for note in plan["notes"]:
            print("FIX: %s" % note)
        if missing:
            print("FIX: no column found for %s. Name it under \"columns\" in intake-config.json. Headings are: %s"
                  % (", ".join(missing), " | ".join(plan["headings"])))
        print("NOTHING WRITTEN")
        return 1
    replies = {os.path.basename(p): read_reply(p) for p in reply_paths(cfg)}
    items_path = cfg.get("items_file") or "reply-items.json"
    if not os.path.exists(items_path):
        print("FIX: %s not found. Run the \"replies\" command, then write it as references/reply-items.md says."
              % items_path)
        print("NOTHING WRITTEN")
        return 1
    with open(items_path, encoding="utf-8-sig") as fh:
        loaded = json.load(fh)
    items = loaded.get("items") if isinstance(loaded, dict) else loaded
    unknown = sorted({text(i.get("reply")) for i in items if text(i.get("reply")) not in replies})
    if unknown:
        print("FIX: reply-items.json names replies that are not in the config: %s. Use the file names printed "
              "by the \"replies\" command." % ", ".join(unknown))
        print("NOTHING WRITTEN")
        return 1
    separator = cfg.get("owner_separator")
    roster = load_roster(cfg)
    for r in replies.values():
        if not r["from_name"] and r["from_address"]:
            r["from_name"] = roster.get(norm(r["from_address"]), "")
        r["who"] = r["from_name"] or r["from_address"] or "Sender not given"
    alerted = load_alerts(cfg["alerts_file"]) if cfg.get("alerts_file") else {}
    by_row = {t["row"]: t for t in plan["tasks"]}
    moved = [n for n, a in alerted.items() if n not in by_row or norm(by_row[n]["name"]) != norm(a["task"])]

    lines, unmatched = [], []      # lines: one per field change
    for item in items:
        reply = replies[text(item.get("reply"))]
        body = "\n".join(reply["lines"])
        quote = text(item.get("quote"))
        base = [reply["id"], reply["who"], reply["received"], quote]
        if not quote or squash(quote) not in squash(body):
            unmatched.append(base + ["These words are not in the reply as the sender wrote it, so the item "
                                     "was left out.", ""])
            continue
        raw_row = item.get("row")
        try:
            row = int(float(text(raw_row))) if text(raw_row) else None
        except ValueError:
            row = None
        if row is None:
            unmatched.append(base + ["The reply gives no row number.",
                                     possible_rows(item, reply, plan["tasks"], alerted, separator)])
            continue
        if row not in by_row:
            unmatched.append(base + ["Row %d is not in the plan export." % row,
                                     possible_rows(item, reply, plan["tasks"], alerted, separator)])
            continue
        task = by_row[row]
        owners = split_owners(task["owner"], separator)
        checks = []
        said = squash(quote)
        if not has_number(row, said):
            checks.append("The row number %d is not in the words quoted for this item" % row)
        if task["parent"]:
            checks.append("Row %d is a summary row with tasks beneath it" % row)
        if alerted and row not in alerted:
            checks.append("This row was not in the alert")
        if row in moved:
            checks.append("The alert had a different task at this row (\"%s\"); the export may not be the one "
                          "the alert was built from" % alerted[row]["task"])
        if reply["from_name"] and owners and norm(reply["from_name"]) not in [norm(o) for o in owners]:
            checks.append("%s is not named as an owner of this task" % reply["from_name"])
        hint = words(item.get("task"))
        if hint and not (hint & words(task["name"])):
            checks.append("The reply names a different task: \"%s\"" % text(item.get("task")))
        current_pct = task["percent"] if isinstance(task["percent"], (int, float)) else None
        changes = []
        pct = item.get("percent")
        if item.get("done") and text(pct) == "":
            pct = 100
        if text(pct) != "":
            try:
                pct = float(text(pct).replace("%", ""))
            except ValueError:
                checks.append("The percent \"%s\" could not be read" % text(pct))
                pct = None
            if pct is not None:
                if not item.get("done") and not has_number(pct, said):
                    checks.append("The figure %s is not in the words quoted for this item" % show_percent(pct))
                if pct < 0 or pct > 100:
                    checks.append("Percent complete must be between 0 and 100")
                if current_pct is not None and pct < current_pct:
                    checks.append("Lower than the plan shows now (%s)" % show_percent(current_pct))
                same = current_pct is not None and abs(pct - current_pct) < 0.05
                changes.append(["% complete", show_percent(current_pct) or "Blank", show_percent(pct),
                                "No change" if same else "Update", pct])
        new_start = task["start"] if isinstance(task["start"], datetime.date) else None
        new_end = task["end"] if isinstance(task["end"], datetime.date) else None
        for key, label in (("start", "Start date"), ("end", "End date")):
            if text(item.get(key)) == "":
                continue
            value = to_date(item.get(key))
            current = task[key] if isinstance(task[key], datetime.date) else None
            if value in (None, "bad"):
                checks.append("The %s \"%s\" could not be read as a date" % (label.lower(), text(item.get(key))))
                continue
            if key == "start":
                new_start = value
            else:
                new_end = value
            if not has_number(value.day, said):
                checks.append("The %s %s is not in the words quoted for this item"
                              % (label.lower(), show_date(value)))
            elif str(value.year) not in said and not re.search(r"[/-]\s*%s(?!\d)" % str(value.year)[2:], said):
                checks.append("The sender gave no year for the %s; %d was assumed" % (label.lower(), value.year))
            if key == "end" and value < as_of:
                checks.append("The new end date is already in the past")
            if abs((value - as_of).days) > 366:
                checks.append("The %s is more than a year from the run date" % label.lower())
            changes.append([label, show_date(current) or "Blank", show_date(value),
                            "No change" if value == current else "Update", value])
        if new_start and new_end and new_end < new_start and any(c[0].endswith("date") for c in changes):
            checks.append("The end date would be before the start date")
        if text(item.get("blocker")):
            changes.append(["Blocker", "", text(item.get("blocker")), "Blocker", text(item.get("blocker"))])
        if text(item.get("note")) or not changes:
            changes.append(["Comment", "", text(item.get("note")) or quote, "Comment", None])
        if not reply["from_name"] and not reply["from_address"] and any(c[3] == "Update" for c in changes):
            checks.append("The sender is not known, so the update cannot be checked against the task owner")
        for field, current, proposed, kind, value in changes:
            lines.append({"row": row, "task": task["name"],
                          "section": task["ancestors"][-1] if task["ancestors"] else task["ws_col"],
                          "owner": task["owner"] or "Unassigned", "field": field, "current": current,
                          "proposed": proposed, "kind": kind, "value": value, "reply": reply,
                          "quote": quote, "checks": list(checks)})

    # Two replies that give different values for the same row and field.
    groups = {}
    for line in lines:
        if line["kind"] in ("Update", "No change"):
            groups.setdefault((line["row"], line["field"]), []).append(line)
    replaced = []
    for (row, field), group in groups.items():
        if len({str(g["value"]) for g in group}) < 2:
            continue
        senders = {g["reply"]["who"] for g in group}
        if len(senders) == 1 and all(g["reply"]["when"] for g in group):
            latest = max(group, key=lambda g: g["reply"]["when"])
            for g in group:
                if g is not latest and str(g["value"]) != str(latest["value"]):
                    replaced.append(g)
            continue
        said = "; ".join("%s says %s" % (g["reply"]["who"], g["proposed"]) for g in group)
        for g in group:
            g["checks"].append("Replies disagree: %s" % said)
    lines = [x for x in lines if not any(x is r for r in replaced)]
    lines.sort(key=lambda x: (x["row"], x["field"]))

    ready = [x for x in lines if not x["checks"]]
    check = [x for x in lines if x["checks"]]
    answered = {x["row"] for x in lines}
    no_reply = [[a["ws"], a["bucket"], n, a["task"], a["owner"], a["end"], a["pct"]]
                for n, a in sorted(alerted.items(), key=lambda kv: (kv[1]["ws"], kv[0])) if n not in answered]
    blockers = [x for x in lines if x["kind"] == "Blocker"]
    silent = [r for r in replies.values() if not any(text(i.get("reply")) == r["id"] for i in items)]

    def update_row(x, with_check=False):
        out = [x["row"], x["task"], x["section"], x["owner"], x["field"], x["current"], x["proposed"],
               x["reply"]["who"], x["reply"]["received"], x["quote"]]
        return out[:2] + ["; ".join(x["checks"])] + out[2:] if with_check else out

    columns = ["Row", "Task", "Section", "Owner", "Field", "Current", "Proposed", "From", "Received", "Their words"]
    style = rd.load_style()
    plan_label = text(cfg.get("plan_label")) or os.path.basename(cfg["plan_file"])
    stem = "plan-updates-%s" % as_of.isoformat()
    real = [x for x in ready if x["kind"] == "Update"]
    meta = {"Plan export": plan_label, "Export saved": text(cfg.get("plan_saved")), "As of": show_date(as_of),
            "Replies read": len(replies), "Alert workbook": text(cfg.get("alerts_label") or cfg.get("alerts_file"))
            or "Not supplied",
            "Status": "Proposed updates for project manager review. The plan has not been changed."}
    counts = [["Replies read", len(replies)],
              ["Proposed updates, ready to enter", len(real)],
              ["Plan rows those updates touch", len({x["row"] for x in real})],
              ["Confirmations with no change", len([x for x in ready if x["kind"] == "No change"])],
              ["Blockers and comments", len([x for x in ready if x["kind"] in ("Blocker", "Comment")])],
              ["Items to check first", len(check)],
              ["Reply items not matched to a row", len(unmatched)],
              ["Replies with nothing to record", len(silent)]]
    if alerted:
        counts.append(["Alerted tasks with no reply", len(no_reply)])
        counts.append(["Alerted tasks in all", len(alerted)])
    how = ("Each line comes from a reply to the plan alert. Quoted copies of the alert under a reply are "
           "ignored. A line is ready when the row is in the plan export, the row number and figure are in the "
           "sender's own words, and nothing on it needs a second look. Everything else is on the Check first "
           "or Not matched sheet with the reason. No row is chosen by guesswork.")
    tables = [
        {"type": "table", "title": "Proposed updates", "columns": columns,
         "rows": [update_row(x) for x in ready] or [["", "None", "", "", "", "", "", "", "", ""]]},
        {"type": "table", "title": "Check first", "columns": columns[:2] + ["What to check"] + columns[2:],
         "rows": [update_row(x, True) for x in check] or [["", "None", "", "", "", "", "", "", "", "", ""]]},
        {"type": "table", "title": "Not matched",
         "columns": ["Reply", "From", "Received", "Their words", "Why", "Possible rows"],
         "rows": unmatched or [["None", "", "", "", "", ""]]}]
    if alerted:
        tables.append({"type": "table", "title": "No reply",
                       "columns": ["Workstream", "Bucket", "Row", "Task", "Owner", "End", "Complete"],
                       "rows": no_reply or [["None", "", "", "", "", "", ""]]})
    tables.append({"type": "table", "title": "Replies read",
                   "columns": ["Reply", "From", "Received", "Items recorded", "Quoted lines ignored", "To look at"],
                   "rows": [[r["id"], r["who"], r["received"],
                             len([i for i in items if text(i.get("reply")) == r["id"]]), r["dropped"],
                             "The sender may have typed answers inside the quoted alert" if r["inline"] else ""]
                            for r in replies.values()]})
    workbook = {"title": "Plan Update Intake: %s" % show_date(as_of), "subtitle": "Proposed plan updates",
                "meta": meta, "sections": [
                    {"heading": "Summary", "blocks": [
                        {"type": "key_value", "columns": ["Measure", "Count"], "items": counts},
                        {"type": "paragraph", "text": how}]},
                    {"heading": "Sheets", "blocks": tables}]}

    def short(rows, cols, limit=40):
        blocks = [{"type": "table", "columns": cols, "rows": rows[:limit]}]
        if len(rows) > limit:
            blocks.append({"type": "paragraph",
                           "text": "The first %d are shown. All %d are in the workbook." % (limit, len(rows))})
        return blocks

    report = [{"heading": "Summary", "blocks": [
        {"type": "paragraph",
         "text": "%d repl%s read. %d proposed update%s on %d plan row%s are ready to enter. %d item%s need a "
                 "check first and %d could not be matched to a row."
                 % (len(replies), "y was" if len(replies) == 1 else "ies were", len(real),
                    "" if len(real) == 1 else "s", len({x["row"] for x in real}),
                    "" if len({x["row"] for x in real}) == 1 else "s", len(check),
                    "" if len(check) == 1 else "s", len(unmatched))},
        {"type": "key_value", "columns": ["Measure", "Count"], "items": counts},
        {"type": "callout", "label": "The plan has not been changed", "tone": "warn",
         "text": "These are proposals taken from replies. Review them, then enter the ones you accept in the plan."},
        {"type": "paragraph", "text": how}]}]
    report.append({"heading": "Proposed updates", "blocks": short(
        [[x["row"], x["task"], x["field"], x["current"], x["proposed"], x["reply"]["who"], x["quote"]]
         for x in ready], ["Row", "Task", "Field", "Current", "Proposed", "From", "Their words"])
        if ready else [{"type": "paragraph", "text": "None."}]})
    if check:
        report.append({"heading": "Check first", "blocks": short(
            [[x["row"], x["task"], "%s: %s" % (x["field"], x["proposed"]), "; ".join(x["checks"]),
              x["reply"]["who"], x["quote"]] for x in check],
            ["Row", "Task", "Proposed", "What to check", "From", "Their words"])})
    if unmatched:
        report.append({"heading": "Not matched to a row", "blocks": short(
            [[u[1], u[3], u[4], u[5]] for u in unmatched], ["From", "Their words", "Why", "Possible rows"])})
    if blockers:
        report.append({"heading": "Blockers reported", "blocks": short(
            [[x["row"], x["task"], x["proposed"], x["reply"]["who"]] for x in blockers],
            ["Row", "Task", "Blocker", "From"])})
    if alerted:
        by_ws = {}
        for r in no_reply:
            by_ws[r[0]] = by_ws.get(r[0], 0) + 1
        blocks = [{"type": "paragraph",
                   "text": "%d of %d alerted tasks have no reply in the replies supplied."
                           % (len(no_reply), len(alerted))}]
        if no_reply:
            blocks.append({"type": "table", "columns": ["Workstream", "Tasks with no reply"],
                           "rows": [[k, v] for k, v in by_ws.items()]})
            blocks += short([[r[0], r[2], r[3], r[4], r[1]] for r in no_reply],
                            ["Workstream", "Row", "Task", "Owner", "Bucket"])
        report.append({"heading": "No reply yet", "blocks": blocks})
    review = {"title": "Plan Update Intake: %s" % show_date(as_of),
              "subtitle": "Summary for the project management team", "meta": meta, "sections": report}

    for name, content in (("updates-workbook.json", workbook), ("updates-report.json", review)):
        with open(name, "w", encoding="utf-8") as fh:
            json.dump(content, fh, indent=1, ensure_ascii=False)
    out = []
    book = rd.load_content("updates-workbook.json")
    try:
        rd.render_xlsx(book, stem + ".xlsx", style)
        out.append(stem + ".xlsx")
    except ImportError as err:
        rd.render_html(book, stem + ".html", style)
        out.append(stem + ".html")
        print("FALLBACK: %s is not available, so the workbook was written as HTML." % err.name)
    doc = rd.load_content("updates-report.json")
    try:
        rd.render_docx(doc, stem + "-summary.docx", style)
        out.append(stem + "-summary.docx")
    except ImportError as err:
        rd.render_html(doc, stem + "-summary.html", style)
        out.append(stem + "-summary.html")
        print("FALLBACK: %s is not available, so the summary was written as HTML." % err.name)
    for name in ("updates-workbook.json", "updates-report.json"):
        if os.path.exists(name):
            os.remove(name)
    print("AS OF: %s | sheet: %s | plan rows read: %d | replies read: %d | items: %d"
          % (as_of.isoformat(), plan["sheet"], len(plan["tasks"]), len(replies), len(items)))
    print("PROPOSED: %d updates on %d rows | no change: %d | blockers and comments: %d"
          % (len(real), len({x["row"] for x in real}), len([x for x in ready if x["kind"] == "No change"]),
             len([x for x in ready if x["kind"] in ("Blocker", "Comment")])))
    print("CHECK FIRST: %d" % len(check))
    print("NOT MATCHED: %d" % len(unmatched))
    if replaced:
        print("REPLACED BY A LATER REPLY FROM THE SAME PERSON: %d" % len(replaced))
    if silent:
        print("REPLIES WITH NOTHING RECORDED: %s" % ", ".join(r["id"] for r in silent))
    look = [r["id"] for r in replies.values() if r["inline"]]
    if look:
        print("LOOK: possible answers typed inside the quoted alert in: %s. Ask the user to paste them."
              % ", ".join(look))
    if alerted:
        print("NO REPLY: %d of %d alerted tasks" % (len(no_reply), len(alerted)))
    else:
        print("NO REPLY: not worked out, because no alert workbook was supplied")
    if moved:
        print("WARNING: %d alerted row%s hold a different task in this export (rows %s). Use the export the "
              "alerts were built from." % (len(moved), "" if len(moved) == 1 else "s",
                                           ", ".join(str(n) for n in sorted(moved)[:15])))
    for path in out:
        print("WROTE: %s" % path)
    return 0


def main(argv):
    if len(argv) == 3 and argv[1] == "inspect":
        return inspect(argv[2])
    if len(argv) == 3 and argv[1] == "replies":
        return show_replies(argv[2])
    if len(argv) == 3 and argv[1] == "run":
        return run(argv[2])
    raise SystemExit(__doc__)


if __name__ == "__main__":
    sys.exit(main(sys.argv))
