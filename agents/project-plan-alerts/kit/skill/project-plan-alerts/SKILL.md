---
name: project-plan-alerts
description: "Builds a daily alert pack from an Excel export of a project plan: overdue and in-progress tasks by workstream, a ready-to-send message for each workstream, a send list and a summary report. Use for project plan alerts, overdue tasks, tasks in progress, daily plan reminder, chase task owners, plan update requests."
---

# Project Plan Alerts

Use this skill when someone names a folder or attaches an Excel export of a project plan and asks for plan alerts, overdue tasks, in-progress tasks, a daily reminder or update requests by workstream.

## How this skill and the agent instructions divide the work

The agent instructions hold the settings (workstreams, who is copied), the alert rules, what to ask the user and what to reply. This skill covers the mechanics: inspecting the export, writing the run settings to one small file, and running the script that applies the rules and builds every file. If the two differ, the agent instructions win.

The script reads every row and does all the selecting, sorting and counting. Do not select or count tasks yourself, and do not retype task names.

## Steps

1. Copy the plan export into the working folder. If there is a roster file, copy it too.
2. Run `python scripts/build_alerts.py inspect <plan file>`. It prints the sheet, the heading row, the column found for each field, whether the export kept the task hierarchy, the top sections of the plan, how the percent column is read, and the values in the owner column.
3. Compare the `TOP SECTIONS` list (or `VALUES IN THE WORKSTREAM COLUMN`) with the workstreams and sections in the agent instructions. If one is missing or spelled differently, or `inspect` prints a `FIX:` line, tell the user what you found and ask. Use the spelling the plan uses.
4. Write `run-config.json` in the working folder, following `references/run-config.md`.
5. Run `python scripts/build_alerts.py run run-config.json`.
6. If it prints `FIX:` and `NOTHING WRITTEN`, correct `run-config.json` as the line says, or ask the user, and run it again.
7. Read the printed lines: `AS OF`, one `WORKSTREAM:` line per workstream, `EXCEPTIONS:`, any `OTHER SECTIONS WITH FLAGGED TASKS:` line, and four `WROTE:` lines. Use these numbers in the reply.
8. Give the user the four files as downloads, then the summary the agent instructions ask for. `references/outputs.md` describes each file, for when the user asks.

## If something goes wrong

- A column is `NOT FOUND`: name the right heading under `columns` in `run-config.json`. If you cannot tell which heading it is, ask the user.
- `HIERARCHY: NOT kept`: the export lost its section rows. Ask the user which column holds the workstream and name it under `columns`. If there is none, ask who is in each workstream and list them under `members`.
- `OWNER VALUES` shows names written as "Last, First": set `owner_separator` so one person is not split into two.
- The export is in a folder and cannot be copied into the working folder: ask the user to attach it in the chat.
- A workstream prints `overdue: 0 | in progress: 0 | people: 0`: its section name probably does not match the plan. Check the `Exceptions` sheet and the `TOP SECTIONS` list, and ask.
- The script prints `FALLBACK:`: the Excel or Word library is missing and that file was written as HTML. Give the user the HTML file and say why.
- Scripts cannot run at all: say the pack could not be built. Do not list tasks from your own reading of the file.
- The user supplies a roster, a correction or another date later: update `run-config.json` and run the script again.
