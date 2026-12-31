# intake-config.json

The settings file you write. `scripts/build_updates.py replies` and `run` both read it. All example values are made up.

```json
{
  "plan_file": "plan-export.xlsx",
  "plan_label": "Project plan export.xlsx",
  "plan_saved": "16 Dec 2026, 07:40",
  "as_of": "2026-12-16",
  "alerts_file": "plan-alerts-2026-12-16.xlsx",
  "replies_folder": "replies",
  "roster_file": "team-roster.xlsx"
}
```

## Fields

- `plan_file`: the plan export, as named in the working folder. Required. It must be the export the alerts were built from, because row numbers only hold for one export.
- `plan_label`: the file name the user knows it by. `plan_saved`: when it was saved. Both are printed on the files.
- `as_of`: the date the updates are for, as `YYYY-MM-DD`. Always set it; do not rely on the clock of the working folder.
- `alerts_file`: the alert workbook for the same day (`plan-alerts-<date>.xlsx`). Optional. With it, the script flags replies about rows that were not in the alert and lists alerted tasks with no reply. Without it, there is no No reply sheet.
- `replies_folder`: the folder holding one file per reply (`.eml`, `.txt`, `.html`). Or list the files under `replies`: `["replies/reply-01.txt", "replies/reply-02.eml"]`. One of the two is required.
- `roster_file`: optional Excel or CSV file with a column whose heading contains "name" and one whose heading contains "mail". It is used to put a name to a reply that carries only an email address.
- `roster`: optional list of `{"name": "...", "email": "..."}`, for names the user gave in chat.
- `owner_separator`: optional. Set it to `";"` when the plan writes owners as "Last, First", so one person is not split into two.
- `items_file`: optional. The name of the items file when it is not `reply-items.json`.
- `sheet`, `header_row`, `columns`: optional. Set them only when `inspect` chose the wrong sheet, heading row or column:

```json
"columns": {"task": "Activity", "start": "Begin", "end": "Target date", "percent": "Progress", "owner": "Lead"}
```

## How the script reads a reply

- In a text file, lines at the top that begin `From:`, `Sent:`, `Date:`, `To:`, `Cc:` or `Subject:` give the sender and the time. The reply text starts after them.
- Everything from the first line of quoted mail downward is ignored: a second `From:` or `Sent:` line, "Original Message", "On ... wrote:", a line starting with `>`, a row of underscores, the alert's subject, or the alert's opening line.
- Any line laid out like an alert task line (`Row 8: task | owner | end ... | 90% | ...`) is ignored wherever it appears.
- Row numbers count from the first row under the heading row of the export, the same way the alerts count them.
