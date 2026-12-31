---
name: plan-update-intake
description: "Turns replies to project plan alerts into a reviewed list of proposed plan updates: matches each reply to its plan row, shows current and proposed values with the sender's words, flags anything to check, and lists who has not replied. Use for plan update intake, reply summary, end-of-day plan updates, who has not replied."
---

# Plan Update Intake

Use this skill when someone supplies the project plan export and the replies to the plan alerts, as saved files or pasted text, and asks for the plan updates, the reply summary or who has not replied.

## How this skill and the agent instructions divide the work

The agent instructions hold what to ask the user, the rules and what to reply. This skill covers the mechanics: saving the replies as files, reading them with the quoted alert removed, writing one small file of what each reply says, and running the script that matches every item to the plan and builds the files. If the two differ, the agent instructions win.

Your only reading task is to turn each reply into items. The script does all the matching, checking and counting. Do not match a reply to a row yourself, do not count, and do not retype task names from the plan.

## Steps

1. Copy the plan export into the working folder. Copy the alert workbook and the roster too, if supplied.
2. Put every reply in a `replies` folder in the working folder, one file per reply.
   - A saved email (`.eml`), text file or HTML file: copy it as it is.
   - A reply pasted in the chat: save it as `reply-01.txt`, `reply-02.txt` and so on, exactly as pasted. If the user gave the sender or the time, put them on the first lines as `From: <name>` and `Sent: <date and time>`, then a blank line, then the text. Never tidy or shorten the text.
3. Run `python scripts/build_updates.py inspect <plan file>`. If it prints `FIX:`, ask the user which heading is meant.
4. Write `intake-config.json`, following `references/intake-config.md`.
5. Run `python scripts/build_updates.py replies intake-config.json`. It prints each reply as the sender wrote it, after `|`, with the quoted copy of the alert removed.
6. Write `reply-items.json` from those printed lines only, following `references/reply-items.md`. One item for each task a reply talks about.
7. Run `python scripts/build_updates.py run intake-config.json`.
8. If it prints `FIX:` and `NOTHING WRITTEN`, correct the file the line names and run it again.
9. Read the printed lines: `AS OF`, `PROPOSED`, `CHECK FIRST`, `NOT MATCHED`, `NO REPLY`, any `WARNING` line, and two `WROTE:` lines. Use these numbers in the reply.
10. Give the user the two files as downloads, then the summary the agent instructions ask for. `references/outputs.md` describes each file, for when the user asks.

## If something goes wrong

- A reply shows `(no new text)`: the sender wrote nothing above the quoted alert. Write no item for it. The script lists it as a reply with nothing recorded.
- A reply prints a `LOOK:` line: the sender may have typed answers inside the quoted alert. Tell the user which reply and ask them to paste those answers as a new reply.
- A reply's own words were cut off because a line of it looks like quoted mail: tell the user which reply, and ask them to paste just the sender's words.
- A reply file is a format the script does not read, such as an Outlook message file: ask the user to paste the text of the reply, or save it as text.
- `NOT MATCHED` includes "These words are not in the reply": the `quote` in that item was not copied exactly. Copy it again from the printed lines and run again. If the words came from the quoted alert, delete the item.
- `WARNING:` about alerted rows holding a different task: the export is not the one the alerts were built from. Tell the user and ask for the right export. Row numbers only hold for one export.
- The script prints `FALLBACK:`: the Excel or Word library is missing and that file was written as HTML. Give the user the HTML file and say why.
- Scripts cannot run at all: say the list could not be built. Do not list updates from your own reading of the replies.
- The user sends more replies later: add the files to the `replies` folder, add their items to `reply-items.json` and run the script again.
