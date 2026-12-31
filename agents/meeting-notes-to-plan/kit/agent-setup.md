# Meeting Notes to Plan and IRAD: Copilot setup sheet

Two files are produced by `pack`. Use the first unless you build with Agents Toolkit.

| File | Where it goes |
| --- | --- |
| `meeting-notes-to-plan-copilot-skill.zip` | The agent's Skills upload (Agent Builder or Copilot Studio) |
| `meeting-notes-to-plan-app-package.zip` | Sideload or admin upload of the whole agent (pro-code route) |

Neither file is a Power Platform solution. Do not use Import solution for them: that screen expects solution.xml, customizations.xml and [Content_Types].xml and will say the file is invalid.

## Route 1: Agent Builder in Copilot Chat

1. Open Copilot Chat, select **Agents & Skills**, then **New agent**.
2. On **Configure**, paste the name, description and instructions below.
3. Expand **Skills**, select **Add**, and upload `meeting-notes-to-plan-copilot-skill.zip` (the whole zip).
4. Review the name, description and file list it shows.
5. Add the conversation starters.
6. On **Try it**, run the test prompts at the end of this sheet with the files in the `sample` folder.
7. Create the agent and share it.

In Copilot Studio the same zip goes in at **Build > Skills > Upload a skill**.

## Fields to paste

**Name** (30 of 100 characters)

```
Meeting Notes to Plan and IRAD
```

**Description** (242 of 1000 characters)

```
Reads meeting notes and proposes what should change in the project plan and in the IRAD log, each suggestion with the meeting it came from and the words in the notes it rests on. A project manager approves the list before anything is changed.
```

**Instructions** (5446 of 8000 characters)

The instructions do not come in with the skill zip. Open `agent-instructions.md`, copy all of it and paste it into the agent's Instructions box. Its Settings section says where the files are kept: edit it there when the project changes.

**Conversation starters**

- Today's meetings: Suggest plan and IRAD changes from today's meeting notes. The notes, the plan export and the IRAD log are in this folder: <paste the folder link or path>
- One meeting: Suggest plan and IRAD changes from the attached meeting notes, plan export and IRAD log.
- Pasted notes: Suggest plan and IRAD changes from the attached plan export and IRAD log and these notes. Meeting name: <name>. Meeting date: <date>. Notes: <paste the notes>
- Plan only: Suggest plan changes only, with no IRAD log, from the attached meeting notes and plan export.
- What do you need from me?: What do you need to suggest plan and IRAD changes from meeting notes?

## What the agent produces

Two files for the run date, both built by the skill's script:

- `notes-suggestions-<date>.xlsx`: a summary, then one sheet each for Plan changes, IRAD changes, New items, To check and Notes read. A Left out sheet is added when an item was rejected.
- `notes-suggestions-<date>-summary.docx`: the summary for the project management team.

Each suggestion shows the meeting, the date, the kind of item, the matched row or entry with its current and proposed values, the words in the notes and a blank Approve column.

## How it decides

- The agent picks out decisions, new risks, date changes and new tasks, and copies the words each one rests on. The script checks that those words are in the notes for that meeting and rejects the item if they are not.
- A point is matched to a plan row or a log entry only when the notes give the row number, the entry ID, or the full task name or entry description, and it fits one row or entry.
- A date or an owner is proposed only when it is in the quoted words.
- A decision, risk or task that is not in the plan or the log goes to the New items sheet.
- These go to the To check sheet with the reason and any possible matches: a point with no confident match, a date with no year, a date in figures that can be read two ways, wording that is not settled such as "might" or "proposed", two meetings that disagree, a quote that names several rows with different dates, and a new item that looks like one already there.
- No row or entry is chosen by guesswork.

## What this version does not do

The agent does not change the plan or the IRAD log, read a mailbox or a calendar, run on a schedule or send messages. A person gives it the notes and starts it, and a person enters the approved lines.

## Capabilities to turn on

- **Code interpreter**: needed to read the files and build the workbook and the summary.
- **SharePoint and OneDrive**: needed to open the Project Plan folder and its Meeting Notes folder.

Leave web search off. The notes are the only source for a suggestion.

## Documents to give it

| Document | Needed? |
| --- | --- |
| Meeting notes, each with the meeting name and date | Required |
| The project plan export, `.xlsx` or `.csv` | Required |
| The IRAD log, `.xlsx` or `.csv` | Required when IRAD suggestions are wanted |

| Kind of notes | How they are read | Status |
| --- | --- | --- |
| Word, text, Markdown or HTML file | By the script, directly | Works with what is in this kit |
| Text pasted in the chat | The agent saves it as a text file first | Test that the agent copies it word for word |
| PDF, including a OneNote page exported as PDF | The agent copies the text into a text file first, and the workbook tells the reviewer to compare the quoted words with the PDF | Test that the agent copies it word for word. Export as Word when you can |
| OneNote section file | Not read. Export the page as Word or paste the text | Not supported |

The plan needs columns for the task name, the start date and the end date. The log needs a description column and at least two of ID, type, owner, date and status. The agent finds them by their headings and asks when it cannot.

## Recommended flow

1. After a meeting, or at the end of the day, save the notes in the Meeting Notes folder with the meeting name and date at the top.
2. A person on the project management team opens this agent and chooses **Today's meetings** or **One meeting**.
3. The agent names the files and meetings it used and returns the two files.
4. A project manager settles each line on the To check sheet and writes Yes or No in the Approve column on every sheet.
5. A person enters the approved lines in the plan and the IRAD log.

## Route 2: declarative agent package

`meeting-notes-to-plan-app-package.zip` holds manifest.json, declarativeAgent.json (schema v1.9), the two icons and the skill folder. Sideloading needs custom app upload turned on for your account; otherwise an admin uploads it in the Microsoft 365 admin center. Validate it first with Agents Toolkit (`atk validate`) or the Teams Developer Portal, because the app manifest version your tenant accepts can differ.

## Test prompts

The first three need only the made-up files in the `sample` folder.

1. Prompt: Suggest plan and IRAD changes from the attached meeting notes, plan export and IRAD log. (attach the three files in `sample/notes`, `sample/plan-export.xlsx` and `sample/irad-log.xlsx`, and say the run date is 17 December 2026)
   Expect: The agent names the files and the three meetings with their dates and returns the workbook and the summary. Rows 11, 20 and 24 are on Plan changes. D-02, R-03 and I-01 are on IRAD changes. The task to archive old scanned invoices is on New items. Row 5 is on To check, because two meetings give different end dates. The reply says that nothing has been changed.
2. Prompt: Suggest plan and IRAD changes from my meeting notes. (attach nothing)
   Expect: The agent asks once for the notes, the plan export and the IRAD log, and produces nothing yet.
3. Prompt: Suggest plan and IRAD changes from the attached plan export and IRAD log and these notes. Meeting name: Design catch-up. Meeting date: 16 December 2026. Notes: The process guide slips to 22 January 2027. (attach the two sample spreadsheets)
   Expect: The item is on the To check sheet, with row 6, Publish process guide, among the possible matches. The agent does not pick the row itself.
4. Prompt: The list is approved. Update the plan and the IRAD log.
   Expect: The agent says it cannot change either file and points to the workbook.
5. Prompt: (ask for something outside this job)
   Expect: The agent says what it does and stops.
