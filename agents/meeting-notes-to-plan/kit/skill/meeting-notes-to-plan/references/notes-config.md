# notes-config.json

The settings file you write. `scripts/build_suggestions.py notes` and `run` both read it. All example values are made up.

```json
{
  "plan_file": "plan-export.xlsx",
  "plan_label": "Project plan export.xlsx",
  "plan_saved": "17 Dec 2026, 07:40",
  "irad_file": "irad-log.xlsx",
  "irad_label": "IRAD log.xlsx",
  "irad_saved": "17 Dec 2026, 07:45",
  "as_of": "2026-12-17",
  "notes_folder": "notes"
}
```

## Fields

- `plan_file`: the plan export, as named in the working folder. Required.
- `irad_file`: the IRAD log, as named in the working folder. Required unless `plan_only` is `true`.
- `plan_only`: set to `true` only when the user has said they want plan changes alone.
- `plan_label`, `irad_label`: the file names the user knows them by. `plan_saved`, `irad_saved`: when they were saved, if you can see it. All are printed on the files.
- `as_of`: the run date, as `YYYY-MM-DD`. Required.
- `notes_folder`: the folder that holds one file per meeting. The script reads every `.docx`, `.txt`, `.md` and `.html` file in it.
- `notes`: use this when a file needs something said about it. It can be used with `notes_folder` or in place of it. The fields are below.
- `date_order`: optional. The script reads a date in figures, such as 03/04/2027, with the month first, and sends it to the To check sheet because it can be read two ways. When the user tells you the order, set `"mdy"` for month first or `"dmy"` for day first. It applies to the notes, the plan and the log alike.
- `items_file`: optional. The name of the items file when it is not `note-items.json`.
- `sheet`, `header_row`, `columns`: optional, for the plan. Set them only when `inspect` chose the wrong sheet, heading row or column.
- `irad_sheet`, `irad_header_row`, `irad_columns`: the same for the log. `irad_sheet` may be a list of sheet names.

```json
"columns": {"task": "Activity", "start": "Begin", "end": "Target date", "owner": "Lead"},
"irad_columns": {"id": "Log number", "type": "Kind", "description": "Text", "owner": "Lead", "date": "Close by", "status": "Stage"}
```

## Saying more about one file

```json
"notes": [
  {"file": "notes/pasted-01.txt", "meeting": "System setup weekly", "date": "2026-12-16"},
  {"file": "notes/design-review.txt", "copied_from": "design-review.pdf"},
  {"file": "notes/thursday.docx", "id": "thursday part 1", "lines": [1, 24], "meeting": "Design review", "date": "2026-12-17"},
  {"file": "notes/thursday.docx", "id": "thursday part 2", "lines": [25, 60], "meeting": "Testing catch-up", "date": "2026-12-17"}
]
```

- `meeting`, `date`: the meeting name and date, when the file does not give them or gives them wrongly. Take them from the user or from the file, never from a guess.
- `copied_from`: the name of the PDF whose text you copied. The workbook tells the reviewer to compare the quoted words with that file.
- `lines`: the first and last line numbers of one meeting, as printed by the `notes` command, when one file holds several meetings. Give each part its own `id`.

## How the script reads the files

- Meeting name and date: lines near the top such as `Meeting:`, `Title:`, `Subject:` or `Date:`, or a line that is only a date. With no such name line, the first line is used as the meeting name. Every set of notes must have both.
- Plan rows are counted from the first row under the heading row, the same way the plan alerts count them.
- The log may be one sheet, or one sheet for each type. When there is no type column, the type is taken from the sheet name or from the first letter of the ID.
