---
name: meeting-notes-to-plan
description: "Turns meeting notes into a list of suggested changes to the project plan and the IRAD log: decisions, new risks, date changes and new tasks, each matched to a plan row or log entry or marked as new, with the meeting and the words it rests on. Use for meeting notes to plan, notes to IRAD, what changed in today's meetings."
---

# Meeting Notes to Plan and IRAD

Use this skill when someone supplies meeting notes, the project plan export and the IRAD log, and asks what should change in the plan or the log.

The IRAD log is the programme's log of issues, risks, actions and decisions.

## How this skill and the agent instructions divide the work

The agent instructions hold what to ask the user, the rules and what to reply. This skill covers the mechanics: saving the notes as files, reading them, writing one small file of the points they contain, and running the script that matches every point and builds the files. If the two differ, the agent instructions win.

Your only reading task is to turn the notes into items, each resting on words copied from the notes. The script does all the matching, checking and counting. Do not match an item to a plan row or a log entry yourself, and do not count. The script only reads the plan and the log. It never writes to them.

## Steps

1. Copy the plan export and the IRAD log into the working folder.
2. Put the notes in a `notes` folder in the working folder, one file per meeting.
   - A Word, text, Markdown or HTML file (`.docx`, `.txt`, `.md`, `.html`): copy it as it is.
   - A PDF: the script does not read PDF. Copy its text word for word into a `.txt` file, and name the PDF under `copied_from` in the settings file. Never tidy or shorten the text.
   - Notes pasted in the chat: save them as `pasted-01.txt`, `pasted-02.txt` and so on, exactly as pasted. Put `Meeting: <name>` and `Date: <date>` on the first two lines, as the user gave them.
3. Run `python scripts/build_suggestions.py inspect <plan file> <IRAD log file>`. Check that the columns it names are the right ones. If it prints `FIX:` or a column it needs is `NOT FOUND`, ask the user which heading is meant.
4. Write `notes-config.json`, following `references/notes-config.md`.
5. Run `python scripts/build_suggestions.py notes notes-config.json`. It prints each set of notes with its meeting name and date. If either is `NOT GIVEN`, or the name came from the first line and does not look like a meeting name, ask the user.
6. Read every printed line. Write `note-items.json` from those lines only, following `references/note-items.md`. One item for each decision, risk, date change or new task.
7. Go back over the printed lines once and confirm that no decision, risk, date change or new task was missed.
8. Run `python scripts/build_suggestions.py run notes-config.json`.
9. If it prints `NOTHING WRITTEN`, correct what each `FIX:` line names and run it again.
10. If it prints `REJECTED:`, the quoted words are not in the notes. Copy them again from the printed lines, or delete the item if the notes do not say it, then run again.
11. Read the printed lines: `AS OF`, `PLAN CHANGES`, `IRAD CHANGES`, `NEW ITEMS`, `TO CHECK`, and two `WROTE:` lines. Use these numbers in the reply.
12. Give the user the two files as downloads, then the summary the agent instructions ask for. `references/outputs.md` describes each file, for when the user asks.

## If something goes wrong

- A notes file is a type the script does not read, such as a OneNote section file: ask the user to export the page as Word or PDF, or to paste the text.
- `NOT READ` names a file in the notes folder: tell the user which file was not read.
- An item is on the To check sheet because its row, ID, date or owner is not in the quoted words: make the quote longer if the notes give it in the same place. If the notes do not give it, leave the item as it is. Never add a value to clear a check.
- The user wants plan changes only and has no IRAD log: set `plan_only` to `true`. Risks and decisions then go to the To check sheet, because they cannot be compared with the log.
- The script prints `FALLBACK:`: the Excel or Word library is missing and that file was written as HTML. Give the user the HTML file and say why.
- Scripts cannot run at all: say the list could not be built. Do not list suggestions from your own reading of the notes.
- The user sends more notes later: add the files to the `notes` folder, add their items to `note-items.json` and run the script again.
