"""Match points taken from meeting notes to the project plan and the IRAD log, and build the list of suggested changes.

Usage:
  python scripts/build_suggestions.py inspect <plan.xlsx or .csv> [<irad log.xlsx or .csv>]
      Lists the sheet, the heading row and the columns it would use in each file.
  python scripts/build_suggestions.py notes notes-config.json
      Prints each set of meeting notes with its meeting name and date.
  python scripts/build_suggestions.py run notes-config.json
      Checks every item in note-items.json against the notes, the plan and the log and writes:
        notes-suggestions-<date>.xlsx           plan changes, IRAD changes, new items, items to check
        notes-suggestions-<date>-summary.docx   the summary for the project management team
The layout of notes-config.json and note-items.json is in references/.
The plan and the log are only read. This script never writes to either of them.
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

PLAN_COLUMNS = {
    "task": ["task name", "task", "activity", "name", "description", "primary column", "milestone"],
    "start": ["start date", "start", "planned start", "begin"],
    "end": ["end date", "finish date", "finish", "end", "due date", "due", "planned finish"],
    "percent": ["% complete", "percent complete", "% done", "complete %", "pct complete", "completion", "complete"],
    "owner": ["assigned to", "owner", "responsible", "resource", "assignee", "resource names"],
    "status": ["status", "state"],
    "workstream": ["workstream", "work stream", "team", "track"],
}
IRAD_COLUMNS = {
    "id": ["id", "irad id", "entry id", "item id", "log id", "ref", "reference", "irad #", "item #", "id #", "#",
           "no", "no.", "number"],
    "type": ["type", "irad type", "item type", "entry type", "log type", "category", "irad"],
    "description": ["description", "item description", "entry description", "details", "detail", "title", "summary",
                    "item", "name", "subject"],
    "owner": ["owner", "assigned to", "responsible", "assignee", "action owner", "risk owner", "raised to"],
    "date": ["due date", "target date", "date due", "due", "target resolution date", "resolution date",
             "review date", "decision date", "date"],
    "status": ["status", "state", "open/closed", "open / closed"],
}
# Tried only when no heading matches the list above exactly.
IRAD_LOOSE = {
    "id": r"(^|\s)id$|\bref(erence)?\b", "type": r"\btype\b", "description": r"\bdescription\b|\bdetails?\b",
    "owner": r"\bowner\b|\bassigned\b|\bresponsible\b", "date": r"\bdue\b|\btarget\b.*\bdate\b",
    "status": r"\bstatus\b",
}
DATE_FORMATS = ["%Y-%m-%d", "%d-%b-%Y", "%d-%b-%y", "%d %b %Y", "%d %B %Y", "%B %d, %Y", "%b %d, %Y", "%B %d %Y",
                "%Y/%m/%d", "%Y-%m-%d %H:%M:%S", "%Y-%m-%dT%H:%M:%S"]
MONTH_FIRST = ["%m/%d/%Y", "%m/%d/%y", "%m/%d/%Y %H:%M"]
DAY_FIRST = ["%d/%m/%Y", "%d/%m/%y", "%d/%m/%Y %H:%M"]
OPTIONS = {"day_first": False, "order_given": False}
KINDS = {"decision": "Decision", "risk": "New risk", "date change": "Date change", "new task": "New task"}
TYPES = {"r": "Risk", "i": "Issue", "a": "Action", "d": "Decision"}


def text(value):
    if value is None:
        return ""
    if isinstance(value, float) and value == int(value):
        return str(int(value))
    return str(value).strip()


def norm(value):
    return re.sub(r"\s+", " ", text(value)).strip().lower()


def to_date(value):
    """Returns a date, None when blank, or "bad"."""
    if value is None or text(value) == "":
        return None
    if isinstance(value, datetime.datetime):
        return value.date()
    if isinstance(value, datetime.date):
        return value
    raw = re.sub(r"\s+", " ", text(value))
    raw = re.sub(r"^(mon|tue|wed|thu|fri|sat|sun)[a-z]*\.?,?\s+", "", raw, flags=re.I)
    raw = re.sub(r"(?<=\d)(st|nd|rd|th)\b", "", raw, flags=re.I)
    for fmt in DATE_FORMATS + (DAY_FIRST if OPTIONS["day_first"] else MONTH_FIRST):
        try:
            return datetime.datetime.strptime(raw, fmt).date()
        except ValueError:
            continue
    return "bad"


def show_date(value):
    return value.strftime("%d %b %Y") if isinstance(value, datetime.date) else ""


def show_cell(value):
    """A date cell as a date, anything else as it is written in the file."""
    found = to_date(value)
    return show_date(found) if isinstance(found, datetime.date) else text(value)


# ------------------------------------------------------------------ reading the plan and the log

def load_sheets(path):
    """Returns {sheet: [{"values": [...], "formats": [...], "outline": n, "indent": n}]}."""
    if not os.path.exists(path):
        raise SystemExit("FIX: file not found: %s" % path)
    if path.lower().endswith(".csv"):
        with open(path, newline="", encoding="utf-8-sig") as fh:
            return {"csv": [{"values": row, "formats": [""] * len(row), "outline": 0, "indent": 0}
                            for row in csv.reader(fh)]}
    if not path.lower().endswith((".xlsx", ".xlsm")):
        raise SystemExit("FIX: %s is not an .xlsx or .csv file. Ask for a copy saved as .xlsx." % path)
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


def find_header(rows, synonyms):
    best, best_score = 0, -1
    for i, row in enumerate(rows[:30]):
        names = [norm(v) for v in row["values"]]
        score = sum(1 for words_ in synonyms.values() if any(n in words_ for n in names))
        if score > best_score:
            best, best_score = i, score
    return best


def map_columns(headings, overrides, synonyms, loose=None):
    """Returns ({field: column index}, [notes])."""
    names = [norm(h) for h in headings]
    found, notes = {}, []
    for field, options in synonyms.items():
        wanted = norm((overrides or {}).get(field))
        if wanted:
            if wanted in names:
                found[field] = names.index(wanted)
            else:
                notes.append("Column \"%s\" named for %s is not in the sheet." % ((overrides or {}).get(field), field))
            continue
        for option in options:
            if option in names and names.index(option) not in found.values():
                found[field] = names.index(option)
                break
    for field, pattern in (loose or {}).items():
        if field in found or norm((overrides or {}).get(field)):
            continue
        for i, name in enumerate(names):
            if i not in found.values() and name and re.search(pattern, name):
                found[field] = i
                break
    return found, notes


def pick_sheet(sheets, wanted, synonyms):
    if wanted:
        match = [n for n in sheets if norm(n) == norm(wanted)]
        if not match:
            raise SystemExit("FIX: no sheet named \"%s\". Sheets: %s" % (wanted, ", ".join(sheets)))
        return match[0]
    best, best_score = None, -1
    for name, rows in sheets.items():
        if not rows:
            continue
        head = find_header(rows, synonyms)
        score = len(map_columns(rows[head]["values"], None, synonyms)[0]) * 10000 + len(rows)
        if score > best_score:
            best, best_score = name, score
    if best is None:
        raise SystemExit("FIX: the file has no rows.")
    return best


def read_plan(path, sheet=None, header_row=None, overrides=None):
    """Rows are numbered from the first row under the heading row, as the other project plan agents number them."""
    sheets = load_sheets(path)
    name = pick_sheet(sheets, sheet, PLAN_COLUMNS)
    rows = sheets[name]
    head = (int(header_row) - 1) if header_row else find_header(rows, PLAN_COLUMNS)
    headings = [text(v) for v in rows[head]["values"]]
    cols, notes = map_columns(headings, overrides, PLAN_COLUMNS)
    body = rows[head + 1:]
    if any(r["outline"] for r in body):
        mode = "outline"
    elif any(r["indent"] for r in body):
        mode = "indent"
    else:
        mode = "none"
    tasks = []
    for offset, row in enumerate(body, start=1):
        values = row["values"]

        def cell(field):
            i = cols.get(field)
            return values[i] if i is not None and i < len(values) else None

        if not any(text(v) for v in values):
            continue
        tasks.append({"row": offset, "name": text(cell("task")), "start": to_date(cell("start")),
                      "end": to_date(cell("end")), "start_raw": cell("start"), "end_raw": cell("end"),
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
            "tasks": tasks, "sheets": list(sheets)}


def entry_type(raw):
    """The IRAD type of an entry from its type cell or its sheet name, or "" when it cannot be told."""
    raw = norm(raw)
    for word in ("risk", "issue", "action", "decision"):
        if re.search(r"\b%ss?\b" % word, raw):
            return word.capitalize()
    return TYPES.get(raw, "")


def read_irad(path, sheet=None, header_row=None, overrides=None):
    """Reads every sheet that looks like a log, so a log with one sheet per type works too."""
    sheets = load_sheets(path)
    if sheet:
        wanted = [sheet] if isinstance(sheet, str) else list(sheet)
        names = [pick_sheet(sheets, w, IRAD_COLUMNS) for w in wanted]
    else:
        names = list(sheets)
    entries, used, notes = [], [], []
    for name in names:
        rows = sheets[name]
        if not rows:
            continue
        head = (int(header_row) - 1) if header_row else find_header(rows, IRAD_COLUMNS)
        headings = [text(v) for v in rows[head]["values"]]
        cols, sheet_notes = map_columns(headings, overrides, IRAD_COLUMNS, IRAD_LOOSE)
        if "description" not in cols or len(cols) < 3:
            if sheet:
                notes += sheet_notes + ["Sheet \"%s\" of the IRAD log has no description column that can be told. "
                                        "Headings are: %s" % (name, " | ".join(headings))]
            continue
        notes += sheet_notes
        used.append({"sheet": name, "header_row": head + 1, "headings": headings, "columns": cols})
        for offset, row in enumerate(rows[head + 1:], start=head + 2):
            values = row["values"]

            def cell(field):
                i = cols.get(field)
                return values[i] if i is not None and i < len(values) else None

            if not text(cell("description")) and not text(cell("id")):
                continue
            ident = text(cell("id"))
            prefix = re.match(r"^([a-z])[\W_]*\d", ident.lower())
            kind = (entry_type(cell("type")) or entry_type(name)
                    or (TYPES.get(prefix.group(1), "") if prefix else ""))
            entries.append({"id": ident, "label": ident or "%s, line %d" % (name, offset), "key": id_key(ident),
                            "type": kind or text(cell("type")), "name": text(cell("description")),
                            "owner": text(cell("owner")), "date": to_date(cell("date")), "date_raw": cell("date"),
                            "status": text(cell("status")), "columns": cols, "headings": headings, "sheet": name})
    if not used:
        listing = "; ".join("%s: %s" % (n, " | ".join(text(v) for v in r[find_header(r, IRAD_COLUMNS)]["values"]))
                            for n, r in sheets.items() if r)
        notes.append("No sheet in the IRAD log has a description column with an ID, owner, date or status beside it. "
                     "Name the columns under \"irad_columns\". Headings found: %s" % listing)
    return {"entries": entries, "used": used, "notes": notes, "sheets": list(sheets)}


def inspect(plan_path, irad_path=None):
    plan = read_plan(plan_path)
    print("PLAN SHEETS: %s" % ", ".join(plan["sheets"]))
    print("USING SHEET: %s | heading row: %d | rows: %d" % (plan["sheet"], plan["header_row"], len(plan["tasks"])))
    for field in ("task", "start", "end", "owner"):
        i = plan["columns"].get(field)
        print("  %-13s %s" % (field + ":", plan["headings"][i] if i is not None else "NOT FOUND"))
    missing = [f for f in ("task", "start", "end") if f not in plan["columns"]]
    if missing:
        print("FIX: no plan column found for %s. Headings are: %s" % (", ".join(missing), " | ".join(plan["headings"])))
    if irad_path:
        log = read_irad(irad_path)
        print("IRAD LOG SHEETS: %s" % ", ".join(log["sheets"]))
        for part in log["used"]:
            print("USING SHEET: %s | heading row: %d" % (part["sheet"], part["header_row"]))
            for field in IRAD_COLUMNS:
                i = part["columns"].get(field)
                print("  %-13s %s" % (field + ":", part["headings"][i] if i is not None else "NOT FOUND"))
        print("IRAD ENTRIES: %d" % len(log["entries"]))
        for note in log["notes"]:
            print("FIX: %s" % note)
    return 0


# ------------------------------------------------------------------ reading the notes

NOTE_TYPES = (".docx", ".txt", ".md", ".html", ".htm")
NOTE_HEADER = re.compile(r"^(meeting name|meeting title|meeting date|meeting|title|subject|date|held on)\s*:\s*(.+)$",
                         re.I)


def html_to_text(raw):
    raw = re.sub(r"(?is)<(script|style|head)[^>]*>.*?</\1>", " ", raw)
    raw = re.sub(r"\s+", " ", raw)
    raw = re.sub(r"(?i)<br\s*/?>|</p>|</div>|</tr>|</li>|</h\d>", "\n", raw)
    raw = re.sub(r"(?i)</t[dh]>\s*(?=<t[dh])", " | ", raw)
    return html.unescape(re.sub(r"<[^>]+>", "", raw))


def docx_to_text(path):
    """Paragraphs and table rows in the order they appear. Text marked as deleted is left out."""
    import docx
    lines = []

    def tag(node):
        return str(node.tag).rsplit("}", 1)[-1]

    def words_of(node):
        out = []
        for part in node.iter():
            if tag(part) == "t":
                out.append(part.text or "")
            elif tag(part) in ("tab", "br", "cr"):
                out.append(" ")
        return "".join(out)

    def walk(node):
        for child in node:
            kind = tag(child)
            if kind == "p":
                lines.append(words_of(child))
            elif kind == "tbl":
                for row in [r for r in child if tag(r) == "tr"]:
                    cells = [" ".join(words_of(p) for p in c.iter() if tag(p) == "p") for c in row if tag(c) == "tc"]
                    lines.append(" | ".join(c.strip() for c in cells))
            elif kind in ("sdt", "sdtContent"):
                walk(child)

    walk(docx.Document(path).element.body)
    return "\n".join(lines)


def read_text_file(path):
    with open(path, "rb") as fh:
        raw = fh.read()
    if raw[:2] in (b"\xff\xfe", b"\xfe\xff"):
        return raw.decode("utf-16")
    try:
        return raw.decode("utf-8-sig")
    except UnicodeDecodeError:
        return raw.decode("cp1252", errors="replace")


def file_lines(path):
    low = path.lower()
    if not os.path.exists(path):
        raise SystemExit("FIX: notes file not found: %s" % path)
    if low.endswith(".pdf"):
        raise SystemExit("FIX: %s is a PDF, which this script cannot read. Copy its text word for word into a .txt "
                         "file, name that file instead and set \"copied_from\" to the PDF's name." % path)
    if not low.endswith(NOTE_TYPES):
        raise SystemExit("FIX: %s is not a type this script reads. Use .docx, .txt, .md or .html." % path)
    if low.endswith(".docx"):
        raw = docx_to_text(path)
    else:
        raw = read_text_file(path)
        if low.endswith((".html", ".htm")):
            raw = html_to_text(raw)
        elif low.endswith(".md"):
            raw = re.sub(r"\*\*|__|`", "", re.sub(r"(?m)^#+\s*", "", raw))
    return [re.sub(r"[ \t\u00a0]+", " ", x).strip() for x in raw.replace("\r\n", "\n").replace("\r", "\n").split("\n")]


def find_heading(lines):
    """Returns (meeting, date text, where the meeting name came from) read from the top of the notes."""
    meeting = date = source = ""
    top = [x for x in lines if x][:8]
    for line in top:
        found = NOTE_HEADER.match(line)
        if found:
            key, value = found.group(1).lower(), found.group(2).strip()
            if "date" in key or key == "held on":
                date = date or value
            elif not meeting:
                meeting, source = value, "the notes"
        elif not date and isinstance(to_date(line), datetime.date):
            date = line
    if not meeting and top and not NOTE_HEADER.match(top[0]) and len(top[0]) <= 100 \
            and not isinstance(to_date(top[0]), datetime.date):
        meeting, source = top[0], "the first line"
    return meeting, date, source


def load_config(path):
    if not os.path.exists(path):
        raise SystemExit("FIX: %s not found. Write it as references/notes-config.md says." % path)
    with open(path, encoding="utf-8-sig") as fh:
        cfg = json.load(fh)
    order = norm(cfg.get("date_order"))
    if order not in ("", "mdy", "dmy"):
        raise SystemExit("FIX: \"date_order\" must be \"mdy\" or \"dmy\".")
    OPTIONS["day_first"], OPTIONS["order_given"] = order == "dmy", bool(order)
    return cfg


def read_notes(cfg):
    wanted = [n if isinstance(n, dict) else {"file": n} for n in (cfg.get("notes") or [])]
    folder, skipped = cfg.get("notes_folder"), []
    if folder:
        if not os.path.isdir(folder):
            raise SystemExit("FIX: notes folder not found: %s" % folder)
        named = {os.path.normpath(text(n.get("file"))) for n in wanted}
        for entry in sorted(os.listdir(folder)):
            path = os.path.join(folder, entry)
            if os.path.normpath(path) in named:
                continue
            if entry.lower().endswith(NOTE_TYPES) and not entry.startswith("~$"):
                wanted.append({"file": path})
            elif os.path.isfile(path):
                skipped.append(entry)
    if not wanted:
        raise SystemExit("FIX: notes-config.json names no notes. List the files under \"notes\" or name a "
                         "\"notes_folder\".")
    notes = {}
    for want in wanted:
        path = text(want.get("file"))
        lines = file_lines(path)
        first = 1
        if want.get("lines"):
            first, last = int(want["lines"][0]), int(want["lines"][1])
            if first < 1 or last < first or first > len(lines):
                raise SystemExit("FIX: the \"lines\" given for %s are not in the file, which has %d lines."
                                 % (path, len(lines)))
            lines = lines[first - 1:last]
        ident = text(want.get("id")) or os.path.basename(path)
        if ident in notes:
            raise SystemExit("FIX: two sets of notes share the name %s. Give each its own \"id\"." % ident)
        meeting, date, source = find_heading(lines)
        if text(want.get("meeting")):
            meeting, source = text(want["meeting"]), "the settings file"
        date = text(want.get("date")) or date
        notes[ident] = {"id": ident, "meeting": meeting, "source": source, "date_text": date, "date": to_date(date),
                        "lines": lines, "first": first, "copied_from": text(want.get("copied_from")),
                        "flat": flatten(lines)}
    copied = {norm(n["copied_from"]) for n in notes.values()}
    return notes, [name for name in skipped if norm(name) not in copied]


def show_notes(config_path):
    notes, skipped = read_notes(load_config(config_path))
    print("NOTES: %d" % len(notes))
    for n in notes.values():
        print("")
        print("NOTE: %s | meeting: %s%s | date: %s" % (
            n["id"], n["meeting"] or "NOT GIVEN", " (from %s)" % n["source"] if n["source"] else "",
            show_date(n["date"]) or ("CANNOT READ \"%s\"" % n["date_text"] if n["date_text"] else "NOT GIVEN")))
        for i, line in enumerate(n["lines"], start=n["first"]):
            if line:
                print("  %3d | %s" % (i, line))
        if not any(n["lines"]):
            print("  (no text found in this file)")
    if skipped:
        print("")
        print("NOT READ, because of their file type: %s" % ", ".join(skipped))
    print("")
    print("Write note-items.json from the lines after the first \"|\" only. See references/note-items.md.")
    return 0


# ------------------------------------------------------------------ matching

PLAIN = {"\u2018": "'", "\u2019": "'", "\u201a": "'", "\u201c": "\"", "\u201d": "\"", "\u2013": "-",
         "\u2014": "-", "\u2212": "-", "\u2026": "...", "\u00a0": " ", "\u200b": "", "\ufeff": ""}
STOP_WORDS = set("a an and any are as at be been before but by can date day do done end entry for from get has have if "
                 "in into is it its may move moves more need needs new next no not now of on open or our out plan risk "
                 "row set should start task that the their then there they this to until up was we week were will "
                 "with would decision decided agreed issue action january february march april june july august "
                 "september october november december jan feb mar apr jun jul aug sep oct nov dec".split())


def squash(value):
    """Lower case, single spaces, plain quotes and dashes, so a retyped quote still matches the notes."""
    raw = text(value)
    for fancy, plain in PLAIN.items():
        raw = raw.replace(fancy, plain)
    return re.sub(r"\s+", " ", raw).strip().lower()


def flatten(lines):
    """The notes as one string. A new line stays only before a blank line or a list mark."""
    out = ""
    for line in lines:
        flat = squash(line)
        starts_new = not flat or re.match(r"^([-*\u2022\u25aa\u25cf]|\d+[.)]\s)", flat)
        out += ("\n" if starts_new else " ") + flat + ("\n" if not flat else "")
    return out.strip()


def find_quote(quote, flat):
    """Returns the sentence of the notes that holds the quote, or None when the quote is not there."""
    said = squash(quote)
    found = re.search(r"(?<!\w)%s(?!\w)" % r"\s+".join(re.escape(w) for w in said.split(" ")), flat)
    if not found or not said:
        return None
    left = max([m.end() for m in re.finditer(r"\n|[.!?;]\s", flat[:found.start()])] or [0])
    if flat[found.end() - 1:found.end()] in ".!?;":
        right = found.end()
    else:
        after = re.search(r"\n|[.!?;](\s|$)", flat[found.end():])
        right = found.end() + after.start() if after else len(flat)
    return re.sub(r"\s+", " ", flat[left:right]).strip()


def plain(value):
    """Letters and digits only, single spaces: for finding a full name inside a quote."""
    return re.sub(r"[^a-z0-9]+", " ", squash(value)).strip()


def words(value):
    return {w[:-1] if len(w) > 3 and w.endswith("s") else w
            for w in re.findall(r"[a-z0-9]+", squash(value)) if w not in STOP_WORDS and len(w) > 2 and not w.isdigit()}


def overlap(hint, name):
    return len(hint & words(name))


def looks_same(hint, name):
    """True when two descriptions share enough words that they may be the same thing."""
    other = words(name)
    shared = len(hint & other)
    return shared >= 3 or (shared >= 2 and shared * 2 >= min(len(hint), len(other)))


def names_in_quote(quote, records):
    """Records whose full name, two words or more, is written out in the quote. Longer names are taken first, so
    a short name inside a longer one does not count twice."""
    left, found = " %s " % plain(quote), []
    for name in sorted({plain(r["name"]) for r in records}, key=len, reverse=True):
        if len(name.split()) >= 2 and " %s " % name in left:
            found += [r for r in records if plain(r["name"]) == name]
            left = left.replace(" %s " % name, " | ")
    return found


def rows_in_quote(said):
    """Row numbers written as row numbers: "row 8", "rows 4, 5 and 6", "row #12"."""
    found = set()
    for m in re.finditer(r"\brows?\s*(?:numbers?|no\.?|#)?\s*((?:#?\d+\s*(?:,\s*and|,|and|&)?\s*)+)", said):
        listed = m.group(1)
        if re.match(r"\s*(%s)" % MONTH, said[m.end():]):
            listed = re.sub(r"\d+\s*$", "", listed)
        found |= {int(n) for n in re.findall(r"\d+", listed)}
    return found


def id_key(ident):
    """"R-04", "r4" and "R 004" give the same key."""
    return tuple(str(int(p)) if p.isdigit() else p for p in re.findall(r"[a-z]+|\d+", text(ident).lower()))


def id_in_quote(ident, said):
    key = id_key(ident)
    if not key:
        return False
    body = r"[\s\-_./#]*".join("0*" + p if p.isdigit() else p for p in key)
    if len(key) == 1 and key[0].isdigit():
        body = (r"(?:irad|entry|item|risk|issue|action|decision|log|id|ref|number|no\.?|#)\s*(?:id|number|no\.?|#)?"
                r"\s*" + body)
        return re.search(r"(?:(?<!\w)|(?=#))%s(?!\w)" % body, said) is not None
    return re.search(r"(?<!\w)%s(?!\w)" % body, said) is not None


MONTH_NAMES = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october",
               "november", "december"]
MONTH = r"(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|" \
        r"oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\b"


def dates_in_quote(said):
    """Every calendar date written in the quote: [{"day", "month", "year" or None, "two_ways", "before"}]."""
    found, taken = [], []

    def add(m, day, month, year, two_ways=False):
        if any(m.start() < b and m.end() > a for a, b in taken) or not (1 <= day <= 31 and 1 <= month <= 12):
            return
        taken.append((m.start(), m.end()))
        if year is not None and year < 100:
            year += 2000
        found.append({"day": day, "month": month, "year": year, "two_ways": two_ways,
                      "before": said[:m.start()].rstrip()})

    def month_of(name):
        return next(i for i, n in enumerate(MONTH_NAMES, 1) if n.startswith(name[:3]))

    for m in re.finditer(r"(?<!\d)(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?!\d)", said):
        add(m, int(m.group(3)), int(m.group(2)), int(m.group(1)))
    for m in re.finditer(r"(?<!\d)(\d{1,2})/(\d{1,2})(?:/(\d{4}|\d{2}))?(?![\d/])", said):
        a, b = int(m.group(1)), int(m.group(2))
        year = int(m.group(3)) if m.group(3) else None
        if a > 12 or (OPTIONS["day_first"] and b <= 12):
            add(m, a, b, year, a <= 12 and a != b and not OPTIONS["order_given"])
        else:
            add(m, b, a, year, b <= 12 and a != b and not OPTIONS["order_given"])
    for m in re.finditer(r"(?<!\d)(\d{1,2})(?:st|nd|rd|th)?(?:\s+of)?[\s-]+(%s)\.?(?:(?:,?\s*|-)(\d{4})(?!\d)|-(\d{2})"
                         r"(?!\d))?" % MONTH, said):
        year = m.group(3) or m.group(4)
        add(m, int(m.group(1)), month_of(m.group(2)), int(year) if year else None)
    for m in re.finditer(r"(?<![a-z])(%s)\.?\s+(\d{1,2})(?:st|nd|rd|th)?(?!\d)(?:,?\s+(\d{4})(?!\d))?" % MONTH, said):
        add(m, int(m.group(2)), month_of(m.group(1)), int(m.group(3)) if m.group(3) else None)
    return found


def check_date(label, raw, said, meeting_date):
    """Returns (date to propose or None, [what to check]). A date that is not in the quote is never proposed."""
    value = to_date(raw)
    if not isinstance(value, datetime.date):
        return None, ["The %s \"%s\" could not be read as a date and was left out" % (label, text(raw))]
    written = dates_in_quote(said)
    hits = [d for d in written if (d["day"], d["month"]) == (value.day, value.month)
            or (d["two_ways"] and (d["month"], d["day"]) == (value.day, value.month))]
    hits = [d for d in hits if d["year"] in (None, value.year)]
    if not hits:
        return None, ["The %s %s is not in the words quoted, so it was left out" % (label, show_date(value))]
    checks = []
    if all(d["two_ways"] for d in hits):
        checks.append("The %s is written in figures that can be read two ways" % label)
    if not any(d["year"] for d in hits):
        checks.append("The notes give no year for the %s; %d was assumed" % (label, value.year))
    if len({(d["day"], d["month"], d["year"]) for d in written}) > 1 and all(
            re.search(r"\b(from|was|were|instead of|rather than|not|originally)( the)?$", d["before"]) for d in hits):
        checks.append("The notes may give %s as the old date, not the new one" % show_date(value))
    if meeting_date and value < meeting_date:
        checks.append("The %s is before the meeting" % label)
    if meeting_date and (value - meeting_date).days > 366:
        checks.append("The %s is more than a year after the meeting" % label)
    return value, checks


NOT_FIRM = re.compile(
    r"\b(might|could|possibly|perhaps|probably|tentative(?:ly)?|provisional(?:ly)?|unless|subject to|"
    r"to be confirmed|tbc|tbd|not agreed|not decided|not confirmed|not move|not moving|not change|not changing|"
    r"no change|undecided|proposed|considering|hopes?|hoping|not agree|rejected|declined)\b|(?<!\d )(?<!in )(?<!by )(?<!of )(?<!early )"
    r"(?<!late )(?<!mid )\bmay\b(?! \d)|\?", re.I)


NEGATION = re.compile(r"\b(not|never|cannot|no longer|nobody)\b|n't\b", re.I)


def doubts(kind, quote, sentence):
    """Reasons to think the notes do not settle the point, including words left out of the quote."""
    out = []
    unsure = NOT_FIRM.search(sentence) or (re.search(r"\bif\b", sentence) if kind == "date change" else None)
    if unsure:
        out.append("The notes may not be final: the sentence says \"%s\"" % unsure.group(0))
    rest = sentence.replace(squash(quote), " ", 1)
    left_out = NEGATION.search(rest)
    if left_out:
        out.append("The quote leaves out part of the sentence that says \"%s\"" % left_out.group(0))
    return out


def mixed_up(quote, tasks, entries, plain_value):
    """True when the quote names several rows or entries and does not make plain which value belongs to which.

    plain_value is True for an owner or a status. For a date, one date shared by every row named is clear enough."""
    said = squash(quote)
    targets = {("row", n) for n in rows_in_quote(said)} | {("row", t["row"]) for t in names_in_quote(quote, tasks)}
    targets |= {("entry", e["label"]) for e in entries if e["id"] and id_in_quote(e["id"], said)}
    targets |= {("entry", e["label"]) for e in names_in_quote(quote, entries)}
    if len(targets) < 2:
        return False
    return plain_value or len({(d["day"], d["month"], d["year"]) for d in dates_in_quote(said)}) > 1


def show_tasks(scored):
    return "; ".join("Row %d: %s (%s)" % (t["row"], t["name"], t["owner"] or "no owner in the plan")
                     for _, _, t in scored)


def show_entries(scored):
    return "; ".join("%s: %s (%s)" % (e["label"], e["name"], ", ".join(x for x in (e["type"], e["status"]) if x)
                                      or "no type or status") for _, _, e in scored)


def nearest(hint, records, least=1, limit=3):
    scored = [(overlap(hint, r["name"]), -i, r) for i, r in enumerate(records) if overlap(hint, r["name"]) >= least]
    scored.sort(key=lambda x: (x[0], x[1]), reverse=True)
    return scored[:limit]


def match_plan(item, quote, said, tasks):
    """Returns (task or None, how it was matched, [what to check]). Never picks between two rows."""
    by_row = {t["row"]: t for t in tasks}
    named = names_in_quote(quote, tasks)
    if text(item.get("row")):
        try:
            row = int(float(text(item.get("row")).lstrip("#")))
        except ValueError:
            return None, "", ["The row \"%s\" is not a number" % text(item.get("row"))]
        if row not in rows_in_quote(said):
            return None, "", ["The notes do not give row %d in the words quoted" % row]
        if row not in by_row:
            return None, "", ["Row %d is not in the plan export" % row]
        task, checks = by_row[row], []
        others = [t for t in named if t["name"] != task["name"]]
        if others and task not in named:
            checks.append("The notes give row %d but name a different task: \"%s\"" % (row, others[0]["name"]))
        elif text(item.get("task")) and not (words(item.get("task")) & words(task["name"])):
            checks.append("The notes name a different task from the one at row %d: \"%s\"" % (row, text(item["task"])))
        if task["parent"]:
            checks.append("Row %d is a summary row with tasks beneath it" % row)
        return task, "Row number in the notes", checks
    if rows_in_quote(said):
        return None, "", ["The words quoted give a row number, but the item does not"]
    if len(named) > 1 and text(item.get("task")):
        named = [t for t in named if plain(t["name"]) == plain(item.get("task"))]
    if len(named) == 1:
        task = named[0]
        return task, "Full task name in the notes", (
            ["Row %d is a summary row with tasks beneath it" % task["row"]] if task["parent"] else [])
    if len(named) > 1:
        return None, "", ["The words quoted fit more than one plan row"]
    return None, "", ["The notes give no row number and no full task name from the plan"]


def match_irad(item, quote, said, entries):
    """Returns (entry or None, how it was matched, [what to check])."""
    wanted = text(item.get("irad"))
    if wanted:
        if not id_in_quote(wanted, said):
            return None, "", ["The notes do not give the ID %s in the words quoted" % wanted]
        hits = [e for e in entries if e["key"] and e["key"] == id_key(wanted)]
        if not hits:
            return None, "", ["Entry %s is not in the IRAD log" % wanted]
        if len(hits) > 1:
            return None, "", ["The IRAD log has %d entries with the ID %s" % (len(hits), wanted)]
        return hits[0], "Entry ID in the notes", []
    listed = [e for e in entries if e["id"] and id_in_quote(e["id"], said)]
    if listed:
        return None, "", ["The words quoted give the ID %s, but the item does not" % listed[0]["id"]]
    named = names_in_quote(quote, entries)
    if len(named) == 1:
        return named[0], "Full entry description in the notes", []
    if len(named) > 1:
        return None, "", ["The words quoted fit more than one IRAD entry"]
    return None, "", []


# ------------------------------------------------------------------ building the list

STATUS_STEMS = {"closed": r"\bclos(e|ed|ing)\b", "resolved": r"\bresolv(e|ed)\b", "open": r"\b(re)?-?open(ed)?\b",
                "complete": r"\bcomplet(e|ed)\b", "completed": r"\bcomplet(e|ed)\b", "approved": r"\bapproved?\b",
                "cancelled": r"\bcancel(led|ed)?\b", "on hold": r"\bon hold\b"}


def check_words(label, value, quote):
    """An owner or status is used only when it is in the quoted words."""
    value = text(value)
    if not value:
        return "", []
    stem = STATUS_STEMS.get(norm(value)) if label == "status" else None
    if " %s " % plain(value) in " %s " % plain(quote) or (stem and re.search(stem, squash(quote))):
        return value, []
    return "", ["The %s \"%s\" is not in the words quoted, so it was left out" % (label, value)]


def check_what(item, quote):
    """The one-line wording is the only text not copied from the notes, so names and figures in it are checked."""
    what, checks = text(item.get("what")), []
    extra = [n for n in re.findall(r"\d+", what) if n.lstrip("0") not in [q.lstrip("0") for q in
                                                                         re.findall(r"\d+", quote)]]
    extra += [n for n in re.findall(r"(?<=[a-z,] )[A-Z][a-z]+", what)
              if n.lower() not in re.findall(r"[a-z]+", squash(quote))]
    if extra:
        checks.append("The wording of this item has something the quoted words do not: %s" % ", ".join(extra))
    return checks


def bad_items(items, notes, cfg):
    """Mistakes in the file itself. Nothing is written until they are put right."""
    out = []
    for i, item in enumerate(items, 1):
        if not isinstance(item, dict):
            out.append("item %d is not an object" % i)
            continue
        if text(item.get("note")) not in notes:
            out.append("item %d names notes \"%s\", which are not in the settings file. Use the names printed after "
                       "NOTE:" % (i, text(item.get("note"))))
        kind = norm(item.get("kind"))
        if kind not in KINDS:
            out.append("item %d has the kind \"%s\". Use one of: %s" % (i, text(item.get("kind")), ", ".join(KINDS)))
        elif kind != "date change" and not text(item.get("what")):
            out.append("item %d has no \"what\"" % i)
        if text(item.get("row")) and text(item.get("irad")):
            out.append("item %d has both a row and an IRAD ID. Write one item for each" % i)
    return out


def run(config_path):
    cfg = load_config(config_path)
    problems = []
    if not cfg.get("plan_file"):
        raise SystemExit("FIX: notes-config.json has no \"plan_file\".")
    as_of = to_date(cfg.get("as_of"))
    if not isinstance(as_of, datetime.date):
        raise SystemExit("FIX: \"as_of\" must be the run date, such as 2026-01-31.")
    if not cfg.get("irad_file") and cfg.get("plan_only") is not True:
        raise SystemExit("FIX: notes-config.json has no \"irad_file\". Ask the user for the IRAD log. Set "
                         "\"plan_only\": true only when the user has said they want plan changes alone.")
    plan = read_plan(cfg["plan_file"], cfg.get("sheet"), cfg.get("header_row"), cfg.get("columns"))
    problems += plan["notes"]
    missing = [f for f in ("task", "start", "end") if f not in plan["columns"]]
    if missing:
        problems.append("no plan column found for %s. Name it under \"columns\" in notes-config.json. Headings are: %s"
                        % (", ".join(missing), " | ".join(plan["headings"])))
    log = None
    if cfg.get("irad_file"):
        log = read_irad(cfg["irad_file"], cfg.get("irad_sheet"), cfg.get("irad_header_row"), cfg.get("irad_columns"))
        problems += log["notes"]
    entries = log["entries"] if log else []
    notes, skipped = read_notes(cfg)
    for n in notes.values():
        if not n["meeting"]:
            problems.append("the notes %s have no meeting name. Ask the user, then set \"meeting\" for that file."
                            % n["id"])
        if not isinstance(n["date"], datetime.date):
            problems.append("the notes %s have no meeting date that can be read. Ask the user, then set \"date\" for "
                            "that file." % n["id"])
    items_path = cfg.get("items_file") or "note-items.json"
    items = []
    if not os.path.exists(items_path):
        problems.append("%s not found. Run the \"notes\" command, then write it as references/note-items.md says."
                        % items_path)
    else:
        with open(items_path, encoding="utf-8-sig") as fh:
            try:
                loaded = json.load(fh)
            except ValueError as err:
                raise SystemExit("FIX: %s is not valid JSON: %s" % (items_path, err))
        items = loaded.get("items") if isinstance(loaded, dict) else loaded
        if not isinstance(items, list):
            raise SystemExit("FIX: %s needs a list called \"items\"." % items_path)
        problems += bad_items(items, notes, cfg)
    if problems:
        for problem in problems:
            print("FIX: %s" % problem)
        print("NOTHING WRITTEN")
        return 1

    tasks = plan["tasks"]
    changes, new, check, rejected = [], [], [], []

    def add(item, note, quote, checks, target="", record=None, field="", current="", proposed="", how="",
            candidates="", value=None):
        """One suggested change, or one item that a person has to look at."""
        if record is not None and value is not None and mixed_up(quote, tasks, entries,
                                                                 not isinstance(value, datetime.date)):
            checks = checks + ["The words quoted name more than one row or entry. Check that this value belongs to "
                               "this one"]
        shown = "Risk" if target == "irad" and norm(item["kind"]) == "risk" else KINDS[norm(item["kind"])]
        line = {"kind": shown, "what": text(item.get("what")) or quote, "note": note,
                "quote": quote, "checks": list(checks), "target": target, "record": record, "field": field,
                "current": current, "proposed": proposed, "how": how, "candidates": candidates, "value": value,
                "meetings": [note["meeting"]], "dates": [show_date(note["date"])], "quotes": [quote]}
        changes.append(line)
        return line

    for number, item in enumerate(items, 1):
        note, kind, quote = notes[text(item["note"])], norm(item["kind"]), text(item.get("quote"))
        sentence = find_quote(quote, note["flat"])
        if sentence is None or len(quote.split()) < 3:
            if not quote:
                why = "The item has no quoted words."
            elif sentence is not None:
                why = "The quoted words are too short to rest a change on. Quote at least three words."
            else:
                other = [n["id"] for n in notes.values() if n is not note and find_quote(quote, n["flat"])]
                why = ("These words are not in the notes %s.%s" % (
                    note["id"], " They are in %s." % ", ".join(other) if other else ""))
            rejected.append([number, KINDS[kind], text(item.get("what")), note["meeting"], show_date(note["date"]),
                             quote, why])
            continue
        said = squash(quote)
        checks = check_what(item, quote)
        if kind in ("date change", "decision"):
            checks += doubts(kind, quote, sentence)
        hint = words(item.get("task")) | words(item.get("what")) | words(quote)
        owner, owner_checks = check_words("owner", item.get("owner"), quote)
        status, status_checks = check_words("status", item.get("status"), quote)

        # A dated change to a plan row.
        entry, how_entry, entry_checks = (match_irad(item, quote, said, entries) if kind != "new task"
                                          else (None, "", []))
        if kind == "date change" and not text(item.get("irad")):
            task, how, match_checks = match_plan(item, quote, said, tasks)
            if task or not entry:
                near = "" if task else show_tasks(nearest(hint, [t for t in tasks if not t["parent"]]))
                if not task and entries and not near:
                    near = show_entries(nearest(hint, entries, 2))
                checks += match_checks
                if owner or owner_checks or status or status_checks:
                    checks.append("The item also gives an owner or a status. Only dates are proposed for a plan row")
                if text(item.get("date")):
                    checks.append("The item does not say whether %s is a start date or an end date"
                                  % text(item.get("date")))
                given, starts = [], {"start": task and task["start"], "end": task and task["end"]}
                for key, label in (("start", "Start date"), ("end", "End date")):
                    if not text(item.get(key)):
                        continue
                    value, date_checks = check_date(label.lower(), item.get(key), said, note["date"])
                    checks += date_checks
                    if value:
                        starts[key] = value
                        given.append((label, show_cell(task[key + "_raw"]) or "Blank" if task else "", value))
                if not given and not any("left out" in c for c in checks):
                    checks.append("The notes give no calendar date for this change")
                if all(isinstance(v, datetime.date) for v in starts.values()) and starts["end"] < starts["start"]:
                    checks.append("The end date would be before the start date")
                for label, current, value in given or [("Date", "", None)]:
                    add(item, note, quote, checks, "plan" if task else "", task, label, current, show_date(value),
                        how, near, value)
                continue
        if kind == "date change" and (text(item.get("start")) or text(item.get("end"))) and not text(item.get("date")):
            item = dict(item, date=item.get("end") or item.get("start"))

        # A change to an entry that is already in the log.
        if entry or entry_checks or kind == "date change":
            checks += entry_checks + owner_checks + status_checks
            if not log:
                checks = [c for c in checks if "is not in the IRAD log" not in c]
                checks.append("No IRAD log was supplied, so this could not be matched")
            near = "" if entry else show_entries(nearest(hint, entries))
            fields = []
            if text(item.get("date")):
                value, date_checks = check_date("date", item.get("date"), said, note["date"])
                checks += date_checks
                if value:
                    fields.append(("date", show_date(value), value))
            elif kind == "date change":
                checks.append("The notes give no calendar date for this change")
            if owner:
                fields.append(("owner", owner, norm(owner)))
            if status:
                fields.append(("status", status, norm(status)))
            if entry:
                expected = {"risk": "Risk", "decision": "Decision"}.get(kind)
                if kind == "risk" and entry["type"] not in ("", expected):
                    checks.append("The notes give this as a risk, but %s is logged as %s"
                                  % (entry["label"], entry["type"]))
                if norm(entry["status"]) in ("closed", "complete", "completed", "cancelled", "resolved"):
                    checks.append("%s is already %s in the log" % (entry["label"], entry["status"].lower()))
                for field, _, _ in fields:
                    if field not in entry["columns"]:
                        checks.append("The log has no %s column" % field)
            if not fields:
                fields = [("comment", text(item.get("what")) if kind != "date change" else "", None)]
            for field, proposed, value in fields:
                label = field.capitalize()
                current = ""
                if entry and field in entry["columns"]:
                    label = entry["headings"][entry["columns"][field]]
                    current = (show_cell(entry["date_raw"]) if field == "date" else entry[field]) or "Blank"
                add(item, note, quote, checks, "irad" if entry else "", entry, label, current, proposed, how_entry,
                    near, value)
            continue

        # Something new, unless it looks like something already there.
        checks += owner_checks + status_checks
        near, dates = "", {}
        for key, label in (("start", "start date"), ("end", "end date"), ("date", "date")):
            if text(item.get(key)):
                value, date_checks = check_date(label, item.get(key), said, note["date"])
                checks += date_checks
                if value:
                    dates[key] = value
        if kind == "new task":
            described = words(item.get("what")) | words(item.get("task"))
            if text(item.get("row")):
                checks.append("The notes give row %s, so the task may already be in the plan" % text(item["row"]))
            alike = [t for t in tasks if looks_same(described, t["name"])]
            if alike:
                checks.append("The plan may already have this task")
            near = show_tasks(nearest(described, alike or tasks, 1 if alike else 2))
        else:
            wanted = {"risk": ("Risk", "Issue", ""), "decision": ("Decision", "")}[kind]
            if not log:
                checks.append("No IRAD log was supplied, so nobody can tell whether this is already logged")
            alike = [e for e in entries if looks_same(hint, e["name"]) and
                     (e["type"] in wanted or e["type"] not in TYPES.values())]
            if alike:
                checks.append("The IRAD log may already have this %s" % kind)
            near = show_entries(nearest(hint, alike or entries, 2))
            related = names_in_quote(quote, tasks) + [t for t in tasks if t["row"] in rows_in_quote(said)]
            if related and not alike:
                near = "; ".join([x for x in (near, "Related plan row %d: %s" % (related[0]["row"],
                                                                                related[0]["name"])) if x])
        if dates.get("start") and dates.get("end") and dates["end"] < dates["start"]:
            checks.append("The end date would be before the start date")
        when = "; ".join("%s %s" % (k.capitalize(), show_date(v)) if k != "date" else show_date(v)
                         for k, v in dates.items())
        line = {"kind": KINDS[kind], "what": text(item["what"]), "note": note, "quote": quote, "checks": checks,
                "for": "Project plan" if kind == "new task" else "IRAD log", "owner": owner, "status": status,
                "when": when, "near": near, "hint": hint, "meetings": [note["meeting"]],
                "dates": [show_date(note["date"])], "quotes": [quote]}
        if checks:
            line.update({"target": "", "record": None, "field": "New entry" if kind != "new task" else "New row",
                         "current": "", "candidates": near, "how": "", "value": None,
                         "proposed": "; ".join(x for x in (line["what"], owner and "Owner: " + owner,
                                                           status and "Status: " + status, when) if x)})
            check.append(line)
        else:
            new.append(line)

    # The same row and field with different values in the notes: a person decides.
    groups = {}
    for line in changes:
        if line["record"] is not None and line["value"] is not None:
            key = line["record"].get("row") or line["record"].get("label")
            groups.setdefault((line["target"], key, line["field"]), []).append(line)
    for group in groups.values():
        if len({str(g["value"]) for g in group}) > 1:
            said = "; ".join("%s (%s) says %s" % (g["note"]["meeting"], show_date(g["note"]["date"]), g["proposed"])
                             for g in group)
            for g in group:
                g["checks"].append("The notes disagree: %s" % said)
    # The same change in two sets of notes becomes one line that names both.
    ready, seen = [], {}
    for line in changes:
        if line["checks"]:
            check.append(line)
            continue
        key = (line["target"], line["record"].get("row") or line["record"].get("label"), line["field"],
               line["proposed"])
        if key in seen:
            first = seen[key]
            if (line["note"]["id"], line["quote"]) != (first["note"]["id"], first["quote"]):
                first["meetings"].append(line["note"]["meeting"])
                first["dates"].append(show_date(line["note"]["date"]))
                first["quotes"].append(line["quote"])
            continue
        seen[key] = line
        ready.append(line)
    for i, line in enumerate(new):
        for other in new[:i]:
            if other["kind"] == line["kind"] and looks_same(words(line["what"]), other["what"]):
                line["near"] = "; ".join(x for x in (line["near"], "Possibly the same as \"%s\" from %s"
                                                     % (other["what"], other["note"]["meeting"])) if x)
                break

    plan_changes = sorted([x for x in ready if x["target"] == "plan"], key=lambda x: (x["record"]["row"], x["field"]))
    irad_changes = [x for x in ready if x["target"] == "irad"]
    return write_files(cfg, as_of, plan, log, notes, skipped, items, plan_changes, irad_changes, new, check, rejected)


def safe(rows):
    """A value that starts with an equals sign must not become a formula in the workbook."""
    return [[" " + v if isinstance(v, str) and v.startswith("=") else v for v in row] for row in rows]


def tidy_tables(path):
    """Gives every table column in the summary room for its longest word, and keeps a heading row with its rows."""
    import docx
    from docx.shared import Cm
    book = docx.Document(path)
    for table in book.tables:
        grid = [[cell.text for cell in row.cells] for row in table.rows]
        if len(grid[0]) < 4:
            continue
        least = [min(4.0, 0.5 + 0.21 * max(len(w) for row in grid for w in (row[i].split() or [""])))
                 for i in range(len(grid[0]))]
        wanted = [min(42, max(len(row[i]) for row in grid)) for i in range(len(grid[0]))]
        spare = max(0.0, 16.6 - sum(least))
        widths = [Cm(a + spare * b / float(sum(wanted))) for a, b in zip(least, wanted)]
        for column, width in zip(table.columns, widths):
            column.width = width
        for row in table.rows:
            for cell, width in zip(row.cells, widths):
                cell.width = width
        for cell in table.rows[0].cells:
            for paragraph in cell.paragraphs:
                paragraph.paragraph_format.keep_with_next = True
    book.save(path)


def write_files(cfg, as_of, plan, log, notes, skipped, items, plan_changes, irad_changes, new, check, rejected):
    def source(x):
        return ["\n".join(x["meetings"]), "\n".join(x["dates"]), "\n".join(x["quotes"])]

    def effect(x):
        return "No change" if x["current"] == x["proposed"] else ("Comment" if x["value"] is None else "Change")

    def matched(x):
        if x["record"] is None:
            return "Not matched"
        if x["target"] == "plan":
            return "Row %d: %s" % (x["record"]["row"], x["record"]["name"])
        return "%s: %s" % (x["record"]["label"], x["record"]["name"])

    plan_rows = [[x["record"]["row"], x["record"]["name"],
                  x["record"]["ancestors"][-1] if x["record"]["ancestors"] else x["record"]["ws_col"],
                  x["record"]["owner"] or "Blank", x["kind"], x["field"], x["current"], x["proposed"], effect(x)]
                 + source(x) + [x["how"], ""] for x in plan_changes]
    irad_rows = [[x["record"]["label"], x["record"]["type"], x["record"]["name"], x["kind"], x["field"], x["current"],
                  x["proposed"], effect(x)] + source(x) + [x["how"], ""] for x in irad_changes]
    new_rows = [[x["for"], x["kind"], x["what"], x["owner"] or "Not given in the notes",
                 x["when"] or "Not given in the notes", x["near"] or "None found"] + source(x) + [""] for x in new]
    check_rows = [[x["kind"], x["what"], "; ".join(dict.fromkeys(x["checks"])), matched(x), x["field"], x["current"],
                   x["proposed"], x["candidates"] or ("" if x["record"] else "None found")] + source(x) + [""]
                  for x in check]
    used = {n: len([i for i in items if text(i.get("note")) == n]) for n in notes}
    silent = [n for n, count in used.items() if not count]
    note_rows = [[n["id"], n["meeting"], show_date(n["date"]), used[n["id"]],
                  "Text copied from %s. Compare the quoted words with that file" % n["copied_from"]
                  if n["copied_from"] else ("No decision, new risk, date change or new task was found"
                                            if n["id"] in silent else "")] for n in notes.values()]
    note_rows += [[name, "", "", 0, "Not read, because of its file type"] for name in skipped]

    plan_label = text(cfg.get("plan_label")) or os.path.basename(cfg["plan_file"])
    irad_label = (text(cfg.get("irad_label")) or os.path.basename(cfg["irad_file"])) if log else "Not supplied"
    saved = [text(cfg.get("plan_saved")), text(cfg.get("irad_saved")) if log else ""]
    meta = {"Date": show_date(as_of), "Meetings": "; ".join("%s (%s)" % (n["meeting"], show_date(n["date"]))
                                                           for n in notes.values()),
            "Plan export": plan_label + (", saved %s" % saved[0] if saved[0] else ""),
            "IRAD log": irad_label + (", saved %s" % saved[1] if saved[1] else ""),
            "Status": "Suggestions for a project manager to approve. The plan and the IRAD log have not been changed."}
    counts = [["Sets of meeting notes read", len(notes)], ["Plan changes", len(plan_rows)],
              ["IRAD changes", len(irad_rows)], ["New items", len(new_rows)], ["Items to check", len(check_rows)],
              ["Items left out", len(rejected)], ["Notes with nothing found", len(silent)]]
    how = ("Each line rests on words quoted from the meeting notes. A line is on the Plan changes or IRAD changes "
           "sheet only when the notes give the row number, the entry ID or the full name, and every date and owner is "
           "in the quoted words. New items were not found in the plan or the log. Everything else is on the To check "
           "sheet with the reason and any possible matches. No row or entry is chosen by guesswork.")
    approve = ("Write Yes or No in the Approve column. A person then enters the approved lines in the plan and the "
               "IRAD log.")
    tail = ["Meeting", "Meeting date", "Words in the notes"]
    plan_cols = ["Row", "Task", "Section", "Owner", "Kind", "Field", "Current value", "Proposed value",
                 "Effect"] + tail + ["Matched by", "Approve"]
    irad_cols = ["Entry", "Type", "Description", "Kind", "Field", "Current value", "Proposed value",
                 "Effect"] + tail + ["Matched by", "Approve"]
    new_cols = ["Suggested for", "Kind", "What is new", "Owner", "Date", "Nearest existing"] + tail + ["Approve"]
    check_cols = ["Kind", "What the notes say", "What to check", "Row or entry", "Field", "Current value",
                  "Proposed value", "Possible matches"] + tail + ["Approve"]

    def sheet(title, columns, rows):
        return {"type": "table", "title": title, "columns": columns,
                "rows": safe(rows) or [["None"] + [""] * (len(columns) - 1)]}

    tables = [sheet("Plan changes", plan_cols, plan_rows), sheet("IRAD changes", irad_cols, irad_rows),
              sheet("New items", new_cols, new_rows), sheet("To check", check_cols, check_rows)]
    if rejected:
        tables.append(sheet("Left out", ["Item", "Kind", "What it said", "Meeting named", "Meeting date",
                                         "Words given", "Why it was left out"], rejected))
    tables.append(sheet("Notes read", ["Notes", "Meeting", "Meeting date", "Items", "To look at"], note_rows))
    workbook = {"title": "Meeting Notes to Plan and IRAD: %s" % show_date(as_of),
                "subtitle": "Suggested changes for approval", "meta": meta, "sections": [
                    {"heading": "Summary", "blocks": [
                        {"type": "key_value", "columns": ["Measure", "Count"], "items": counts},
                        {"type": "paragraph", "text": how}, {"type": "paragraph", "text": approve}]}]}

    def short(rows, columns, limit=40):
        blocks = [{"type": "table", "columns": columns, "rows": rows[:limit]}]
        if len(rows) > limit:
            blocks.append({"type": "paragraph", "text": "The first %d are shown. All %d are in the workbook."
                                                        % (limit, len(rows))})
        return blocks if rows else [{"type": "paragraph", "text": "None."}]

    def came_from(x):
        return "; ".join("%s, %s" % pair for pair in zip(x["meetings"], x["dates"]))

    def plural(number, word):
        return "%d %s%s" % (number, word, "" if number == 1 else "s")

    report = [
        {"heading": "Summary", "blocks": [
            {"type": "paragraph", "text": "%s of meeting notes read. The notes support %s and %s. %s not in the plan "
                                          "or the log, and %s a person to check first."
                % (plural(len(notes), "set"), plural(len(plan_rows), "plan change"),
                   plural(len(irad_rows), "IRAD change"),
                   plural(len(new_rows), "item") + (" is" if len(new_rows) == 1 else " are"),
                   plural(len(check_rows), "item") + (" needs" if len(check_rows) == 1 else " need"))},
            {"type": "key_value", "columns": ["Measure", "Count"], "items": counts},
            {"type": "callout", "label": "Nothing has been changed", "tone": "warn",
             "text": "These are suggestions taken from meeting notes. A project manager approves each line in the "
                     "workbook before anyone changes the plan or the IRAD log."},
            {"type": "paragraph", "text": how}]},
        {"heading": "Plan changes", "blocks": short(
            [[x["record"]["row"], x["record"]["name"], x["field"], x["current"], x["proposed"], came_from(x),
              " / ".join(x["quotes"])] for x in plan_changes],
            ["Row", "Task", "Field", "Current", "Proposed", "Meeting", "Words in the notes"])},
        {"heading": "IRAD changes", "blocks": short(
            [[x["record"]["label"], x["record"]["name"], x["field"], x["current"], x["proposed"], came_from(x),
              " / ".join(x["quotes"])] for x in irad_changes],
            ["Entry", "Description", "Field", "Current", "Proposed", "Meeting", "Words in the notes"])},
        {"heading": "New items", "blocks": short(
            [[x["for"], x["kind"], x["what"], x["owner"] or "Not given", x["when"] or "Not given", came_from(x),
              x["quote"]] for x in new],
            ["For", "Kind", "What is new", "Owner", "Date", "Meeting", "Words in the notes"])},
        {"heading": "To check", "blocks": short(
            [[x["kind"], x["what"], "; ".join(dict.fromkeys(x["checks"])),
              matched(x) if x["record"] else (x["candidates"] or "None found"), came_from(x)] for x in check],
            ["Kind", "What the notes say", "What to check", "Row, entry or possible matches", "Meeting"])}]
    if silent:
        report.append({"heading": "Notes with nothing found", "blocks": [
            {"type": "bullets", "items": ["%s, %s" % (notes[n]["meeting"], show_date(notes[n]["date"]))
                                          for n in silent]}]})
    review = {"title": "Meeting Notes to Plan and IRAD: %s" % show_date(as_of),
              "subtitle": "Summary for the project management team", "meta": meta, "sections": report}
    workbook["sections"].append({"heading": "Sheets", "blocks": tables})

    style, stem, out = rd.load_style(), "notes-suggestions-%s" % as_of.isoformat(), []
    for content, render, name, extension, what in (
            (workbook, rd.render_xlsx, stem, ".xlsx", "workbook"),
            (review, rd.render_docx, stem + "-summary", ".docx", "summary")):
        with open("suggestions-content.json", "w", encoding="utf-8") as fh:
            json.dump(content, fh, indent=1, ensure_ascii=False)
        data = rd.load_content("suggestions-content.json")
        os.remove("suggestions-content.json")
        try:
            render(data, name + extension, style)
            if extension == ".docx":
                tidy_tables(name + extension)
            out.append(name + extension)
        except ImportError as err:
            rd.render_html(data, name + ".html", style)
            out.append(name + ".html")
            print("FALLBACK: %s is not available, so the %s was written as HTML." % (err.name, what))
    print("AS OF: %s | plan rows read: %d | IRAD entries read: %s | notes read: %d | items: %d"
          % (as_of.isoformat(), len(plan["tasks"]), len(log["entries"]) if log else "no log supplied", len(notes),
             len(items)))
    print("PLAN CHANGES: %d" % len(plan_rows))
    print("IRAD CHANGES: %d" % len(irad_rows))
    print("NEW ITEMS: %d" % len(new_rows))
    print("TO CHECK: %d" % len(check_rows))
    for r in rejected:
        print("REJECTED: item %d (%s): %s Words given: \"%s\"" % (r[0], r[1], r[6], r[5]))
    if silent:
        print("NOTES WITH NOTHING FOUND: %s" % ", ".join(silent))
    if skipped:
        print("NOT READ, because of their file type: %s" % ", ".join(skipped))
    for path in out:
        print("WROTE: %s" % path)
    return 0


def main(argv):
    if len(argv) in (3, 4) and argv[1] == "inspect":
        return inspect(*argv[2:])
    if len(argv) == 3 and argv[1] == "notes":
        return show_notes(argv[2])
    if len(argv) == 3 and argv[1] == "run":
        return run(argv[2])
    raise SystemExit(__doc__)


if __name__ == "__main__":
    for stream in (sys.stdout, sys.stderr):
        if hasattr(stream, "reconfigure"):
            stream.reconfigure(encoding="utf-8", errors="replace")
    try:
        code = main(sys.argv)
    except SystemExit as stop:
        if not text(stop.code).startswith("FIX:"):
            raise
        print("%s\nNOTHING WRITTEN" % stop.code)
        code = 1
    sys.exit(code)
