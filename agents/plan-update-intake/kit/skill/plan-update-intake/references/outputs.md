# What the two files contain

`scripts/build_updates.py` builds both. Do not build or edit them by hand. Use this page to answer questions about the files.

## Workbook: `plan-updates-<date>.xlsx`

| Sheet | Contents |
|---|---|
| Summary | The export used, the date, the replies read, and the counts for each sheet |
| Proposed updates | One line per change that is ready to enter: Row, Task, Section, Owner, Field, Current, Proposed, From, Received, Their words. Fields are % complete, Start date, End date, Blocker and Comment. A line whose proposed value equals the current value is a confirmation with no change |
| Check first | The same columns plus What to check. A person decides on each line before anything is entered |
| Not matched | Reply items with no row number, a row that is not in the export, or words that are not in the reply. Shows the sender's words, the reason, and up to three possible rows |
| No reply | Alerted tasks nobody has replied about, by workstream. Present only when the alert workbook was supplied |
| Replies read | Every reply file, its sender and time, how many items were recorded from it, and how many quoted lines were ignored |

## Summary: `plan-updates-<date>-summary.docx`

For the project management team: the counts, the proposed updates, the items to check, the items not matched, the blockers reported, and the tasks with no reply by workstream. Long lists show the first 40 lines; the workbook has them all.

## What the files are not

They are proposals. The plan is not changed. A project manager reads the list and enters the accepted changes in the plan.
