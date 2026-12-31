# run-config.json

The one small file you write. `scripts/build_alerts.py run run-config.json` reads it. All example values are made up.

```json
{
  "plan_file": "plan-export.xlsx",
  "plan_label": "Project plan export.xlsx",
  "plan_saved": "16 Dec 2026, 07:40",
  "as_of": "2026-12-16",
  "workstreams": [
    {"name": "Configuration", "sections": ["System setup"]},
    {"name": "Development team", "sections": ["Data conversion", "Interfaces"]},
    {"name": "Process design"}
  ],
  "roster_file": "team-roster.xlsx",
  "cc": ["plan.office@example.com"]
}
```

## Fields

- `plan_file`: the export, as named in the working folder. Required.
- `plan_label`: the file name the user knows it by. `plan_saved`: when it was saved in the folder. Both are printed on the files.
- `as_of`: the run date as `YYYY-MM-DD`. Always set it; do not rely on the clock of the working folder.
- `workstreams`: required. `name` is the name used on the message. `sections` lists the plan section rows (or workstream column values) that belong to it, spelled as the plan spells them. Leave `sections` out when the section has the same name as the workstream. Every task beneath a matching section row, at any depth, belongs to the workstream.
- `members`, inside a workstream: optional list of people's names, spelled as in the owner column. Use it when the export has no section rows and no workstream column: a task then belongs to the workstream that lists its owner. Listed people always receive that workstream's message.
- `only`: optional list of workstream names, to run a subset.
- `owner_separator`: optional. By default several owners in one cell are split at commas, semicolons, slashes, "&" and "and". If `inspect` shows names written as "Last, First", set this to the character that really separates two people, for example `";"`.
- `roster_file`: optional Excel or CSV file with a column whose heading contains "name" and one whose heading contains "mail".
- `roster`: optional list of `{"name": "...", "email": "..."}`, for addresses the user gave in chat. Used with or without `roster_file`.
- `cc`: addresses copied on every message. Leave empty when none were supplied.
- `sheet`, `header_row`: optional. Set them only when `inspect` chose the wrong sheet or heading row.
- `columns`: optional. Set a field only when `inspect` printed `NOT FOUND` or picked the wrong column:

```json
"columns": {"task": "Activity", "start": "Begin", "end": "Target date",
            "percent": "Progress", "owner": "Lead", "workstream": "Team"}
```

- `wording`: optional. Replace any of the standard lines when the user supplied an example message. `{workstream}`, `{team}` (the workstream name followed by "team") and `{date}` are filled in.

```json
"wording": {
  "greeting": "Hello {team},",
  "intro": "These tasks in the project plan need an update as of {date}.",
  "overdue_ask": "Please reply today with where each task stands and any blocker.",
  "in_progress_ask": "Please reply with the new percent complete and any risk to the end date.",
  "reply_line": "When you reply, give the row number for each task.",
  "sign_off": "Thank you,",
  "sender": "Project management team"
}
```

Keep the meaning of the two asks: overdue asks for an update today and any blocker; in progress asks for the new percent and any risk to the end date.

## How the script treats the data

- Percent complete is read whether the export holds 0.5, 50 or "50%". The scale is decided once for the whole column and `inspect` prints it.
- The person named on a section row (the lead) receives the workstream's message even with no task of their own.
- Dates are read as Excel dates or as text such as 12/16/2026 or 2026-12-16.
- A row with tasks beneath it is a summary row and is not listed.
- Several owners in one cell, separated by commas, semicolons or "and", each count as a member of the workstream.
- An owner written as an email address is used as the address.
- Blank percent is treated as 0%. Blank percent with a status of complete is treated as complete. Each case is listed on the Exceptions sheet.
- Row numbers count from the first row under the heading row of the export. When the whole plan is exported, this is the row number shown in the plan tool. A filtered export has different numbers, so ask for the whole plan.
