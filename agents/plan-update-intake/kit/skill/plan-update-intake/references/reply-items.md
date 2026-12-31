# reply-items.json

The file you write after running the `replies` command. It says what each reply reports, one item per task. The script checks every item against the reply and the plan. All example values are made up.

```json
{"items": [
  {"reply": "reply-01.txt", "row": 8, "percent": 95,
   "quote": "Row 8: 95%, the last records go in tomorrow."},
  {"reply": "reply-01.txt", "row": 10, "done": true,
   "quote": "Row 10 is done."},
  {"reply": "reply-02.eml", "row": 9, "percent": 40, "end": "2026-12-22",
   "blocker": "Waiting for finance to confirm the limits.",
   "quote": "Row 9: 40%. New end date 22 December 2026. Blocker: waiting for finance to confirm the limits."},
  {"reply": "reply-03.txt", "row": null, "task": "Clean supplier data", "percent": 80,
   "quote": "Clean supplier data is at 80% now."}
]}
```

## Fields

- `reply`: the file name printed after `REPLY:`. Required.
- `quote`: the sender's own words for this task, copied exactly from the lines printed after `|`. Required. It may run across lines; join them with a space. Never copy from a quoted alert, and never reword.
- `row`: the plan row number the sender gave. Use `null` when the sender gave none. Never work out a row number from a task name: the script lists possible rows for a person to choose.
- `task`: the task name the sender used, when they named one. Optional. It is used to check the row and to suggest rows when none was given.
- `percent`: the new percent complete the sender stated, as a number. Leave it out when they gave none.
- `done`: `true` when the sender says the task is finished and gives no figure. The script proposes 100%.
- `start`, `end`: a new date the sender stated, as `YYYY-MM-DD`. Leave out when they gave none. If the sender wrote a date with no year, use the year of the run date, or the next year when that date has already passed by more than six months.
- `blocker`: what is stopping the task, in a short sentence using the sender's words.
- `note`: any other point worth a project manager reading, such as a risk to the end date. Optional.

## Rules for writing items

1. One item per task per reply. A reply that covers three rows gives three items.
2. Record only what the sender wrote. If a reply says "making progress" with no figure, write the item with a `note` and no `percent`.
3. Do not write an item for greetings, thanks or a signature.
4. If a sender gives one figure for several rows ("rows 4 and 5 are both at 60%"), write one item for each row with the same quote.
5. If a reply cannot be understood, write one item with `row` as `null` and the unclear words as the `quote`. It will go on the Not matched sheet for a person to read.
6. Never drop a reply because it looks unimportant. Every reply either has an item or shows as "nothing recorded".

## How the script treats an item

- The `quote` must be in the reply as the sender wrote it. If not, the item is left out and listed on the Not matched sheet.
- No row number, or a row that is not in the export: Not matched, with up to three possible rows.
- These go on the Check first sheet with the reason: the row number, the figure or the day of a new date is not in the `quote` for that item; the sender gave no year for a date; the percent is lower than the plan shows, or outside 0 to 100; the row was not in the alert; the sender is not an owner of the task; the reply has no sender and proposes a change; the reply names a different task from the one at that row; the row is a summary row; a new end date is in the past or before the start date; two replies disagree.
- So the `quote` must hold the row number and every figure and date you record for that item. Make the quote long enough to include them.
- When one person sends two replies about the same row, the later one is used.
- Everything else goes on the Proposed updates sheet.
