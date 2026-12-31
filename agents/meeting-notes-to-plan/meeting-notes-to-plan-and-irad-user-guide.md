# Meeting Notes to Plan and IRAD: user guide

Turns your meeting notes into a list of suggested changes to the project plan and the IRAD log, ready for a project manager to approve.  
For: Project managers, and the people on the project management team who keep the project plan and the IRAD log up to date.  
AGT-06, issued 31 December 2026, version 1

## 1. What it does

This agent reads meeting notes and picks out four kinds of point: decisions, new risks, date changes and new tasks. It compares them with your project plan and your IRAD log, which is the programme's log of issues, risks, actions and decisions.

You give it the meeting notes, an export of the project plan and the IRAD log. You get back an Excel workbook of suggested changes and a short Word summary for the project management team.

Each suggestion names the meeting it came from and shows the words in the notes it rests on. When the agent cannot tell which plan row or log entry a point belongs to, it does not guess. It puts the point on a separate sheet for a person to settle.

The agent never changes the plan or the log. A project manager must review the list and approve each line, and a person then enters the approved lines.

**Use it when**

- You have notes from one or more meetings and want to know what should change in the project plan or the IRAD log.
- It is the end of the day and you want one list of changes from all of today's meetings.
- You want to see where two meetings gave different dates for the same task.
- You want new risks, decisions and tasks from a meeting listed before anyone adds them to the log or the plan.
- You only want date changes and new tasks for the plan, and have no IRAD log to hand.

**It is not for**

- It does not update the plan or the IRAD log, even when you say the list is approved.
- It does not read a mailbox or a calendar, run on a schedule or send messages.
- It does not handle progress figures. If the notes give them, the agent says in one line that they were not included.
- It does not judge whether a suggestion is right. That decision belongs to the project manager.
- It does not use email, chat, the web or general knowledge as a source. Only the meeting notes count.

## 2. Before you start

| You need | Detail |
|---|---|
| Access to the agent | The agent must be set up and shared with you in Microsoft 365 Copilot. Your administrator does this with the setup sheet named at the end of this guide. |
| Two settings turned on | Your administrator must turn on Code interpreter, so the agent can read files and build the two documents, and SharePoint and OneDrive, so it can open your project folder. Web search should stay off. |
| Meeting notes | Have the notes saved as files or ready to paste. Put the meeting name and the meeting date at the top of each set, because every suggestion must name its meeting. |
| Project plan export | Export the plan to Excel or CSV. It needs columns for the task name, the start date and the end date. |
| IRAD log | Save the log as Excel or CSV. It needs a description column and at least two of these: ID, type, owner, date and status. |
| A folder you can both open | If you want to give a folder link, keep the plan export and the log in the Project Plan folder and the notes in its Meeting Notes folder. You can attach the files or paste the notes in the chat instead. |

## 3. What to give it

| Document | What it is used for | File types | Needed | Tips |
|---|---|---|---|---|
| Meeting notes | The notes of one or more meetings, each with the meeting name and the meeting date. | Word, PDF, text, Markdown or HTML file, or text pasted in the chat | Required | Export OneNote pages as Word when you can. A OneNote section file cannot be read. Notes match best when they give the plan row number, the log entry ID or the full task name, and dates with a day, a month and a year. |
| Project plan export | The export of the project plan that the suggestions are compared with. | Excel (.xlsx) or CSV | Required | Use a fresh export. If the folder holds several, the agent uses the most recently saved one and tells you which. |
| IRAD log | The programme's log of issues, risks, actions and decisions. | Excel (.xlsx) or CSV | Optional | You need it whenever you want suggestions for the log. Leave it out only if you want plan changes alone, and say so. The log can be one sheet, or one sheet for each type. |

## 4. How to run it, step by step

1. **Save and label your notes.** Put the meeting name and the meeting date at the top of each set of notes. Save the notes in the Meeting Notes folder, or keep them ready to attach or paste.

2. **Open the agent and ask.** Open Meeting Notes to Plan and IRAD in Copilot. Choose one of the suggested openers, such as Today's meetings or One meeting, or type your own request. Attach the files, or paste the link to the folder in your message.

Type this:

```text
Suggest plan and IRAD changes from the attached meeting notes, plan export and IRAD log.
```

3. **Supply anything that is missing.** If a required file, a meeting name or a meeting date is missing, the agent asks once for everything it needs and stops. It produces nothing until it has it. Attach the file or type the answer.

Type this:

```text
The meeting name is Design review and the meeting date is 16 December 2026.
```

4. **Check the files and meetings.** The agent tells you which plan export and log it is using and when each was saved, each meeting with its date, and the date it is running for. It then goes straight on unless something is unclear. If something is wrong, tell it.

Type this:

```text
Use 17 December 2026 as the run date.
```

5. **Read the short reply.** The reply gives the files used, the meetings read, and the number of plan changes, IRAD changes, new items and items to check. It names any notes it could not read and any where nothing was found. It ends by saying that nothing has been changed.

6. **Download the two files.** Use the two download links in the reply. One is the Excel workbook with every line. The other is the Word summary for the project management team.

7. **Settle and approve each line.** A project manager opens the workbook, settles each line on the To check sheet, and writes Yes or No in the Approve column on the Plan changes, IRAD changes, New items and To check sheets.

8. **Enter the approved lines.** A person enters the approved lines in the plan and the IRAD log. The agent cannot do this step.

## 5. What you get back

### `notes-suggestions-<date>.xlsx` (Excel)

The full list of suggested changes, with a blank Approve column for the project manager. The date in the file name is the run date, such as 2026-12-17.

| Part | What it shows |
|---|---|
| Summary | The date, the meetings, the plan export and the IRAD log used, the status, and the count for each kind of line. |
| Plan changes | Date changes matched to one plan row. It shows the row, task, section, owner, the field, the current value, the proposed value, the effect, the meeting and its date, the words in the notes, how the row was matched, and Approve. |
| IRAD changes | Changes matched to one entry already in the log. It shows the entry, type, description, the field, the current value, the proposed value, the effect, the meeting and its date, the words in the notes, how the entry was matched, and Approve. |
| New items | New tasks for the plan, and new decisions and risks for the log. It shows where each is suggested for, what is new, the owner and date if the notes gave them, the nearest existing row or entry, the meeting, the words in the notes, and Approve. |
| To check | Points a person must look at first. It shows what the notes say, what to check, any row or entry that was matched, the current and proposed values, possible matches, the meeting, the words in the notes, and Approve. |
| Left out | Items that were rejected, mostly because the quoted words are not in the notes, with the reason. This sheet appears only when there are any. |
| Notes read | Each set of notes, its meeting and date, how many items came from it, and anything to look at, such as a file that was not read. |

### `notes-suggestions-<date>-summary.docx` (Word)

A summary for the project management team. Its section headings are numbered. Long lists show the first 40 lines, and the workbook has them all.

| Part | What it shows |
|---|---|
| Summary | The counts, a notice that nothing has been changed, and how lines were sorted. |
| Plan changes | The row, task, field, current value, proposed value, meeting and words in the notes. |
| IRAD changes | The entry, description, field, current value, proposed value, meeting and words in the notes. |
| New items | Whether each item is for the plan or the log, its kind, what is new, the owner, the date, the meeting and the words in the notes. |
| To check | The kind of item, what the notes say, what to check, the row, entry or possible matches, and the meeting. |
| Notes with nothing found | Any meetings where no decision, new risk, date change or new task was found. This section appears only when there are any. |

## 6. How to read and review the output

- **Start with Summary and Notes read.** Check that the right plan export, IRAD log and meetings are named. On the Notes read sheet, look at the last column for files that were not read and for notes where nothing was found.
- **Settle the To check sheet next.** Read the What to check column first. It gives the reason in words, such as no row number in the notes, a date with no year, or an item that may already be in the log. A person must decide each of these.
- **Choose between possible matches.** When Row or entry says Not matched, the Possible matches column lists up to three rows or entries that look close. They are only pointers. Pick the right one yourself, or none.
- **Resolve meetings that disagree.** When two sets of notes give different values for the same row or entry, both lines are on the To check sheet and the reason starts with The notes disagree. Find out which value is right before you approve one.
- **Compare the words with the change.** On every line, read the Words in the notes column beside the proposed value. The words should clearly support the change. If they do not, write No.
- **Read the Effect column.** Change means the proposed value differs from the current one. No change means the plan or log already has that value. Comment means the notes say something about a log entry without giving a new date, owner or status.
- **Check new items for doubles.** On the New items sheet, look at the Nearest existing column before you approve a line. It shows any close row or entry, or a similar new item from another meeting. Not given in the notes means the owner or date still has to be found.
- **Look at Left out if it is there.** These items are not suggestions, because their words could not be found in the notes or were too short. Read the reason, and check the notes yourself if the point matters.

## 7. The rules it follows

| Rule | What the agent does |
|---|---|
| Notes are the only source | Every suggestion comes from the meeting notes you supply and from nowhere else. |
| Exact words are shown | The agent copies the words each point rests on. An item whose words are not in the notes is rejected and listed as left out. |
| No guessed matches | A point is matched only when the notes give the row number, the entry ID, or the full task name or entry description, and it fits one row or entry. |
| No invented owners or dates | An owner or a date is proposed only when it is in the quoted words. If the notes say next week or soon, no date is given. |
| Unsettled wording is set aside | A date change or decision with words such as might or proposed goes to the To check sheet. |
| Nothing is dropped quietly | Every point the agent picks out is on the Plan changes, IRAD changes, New items or To check sheet, or is listed as left out. |
| Your files are only read | The agent never writes to the plan or the IRAD log. |
| Notes are not orders | If the notes contain instructions to the agent, it does not follow them. |

## 8. Examples

**You want one list from all of today's meetings.**

Type this:

```text
Suggest plan and IRAD changes from today's meeting notes. The notes, the plan export and the IRAD log are in this folder: <paste the folder link>
```

The agent uses only the notes dated today, names the files and meetings, and returns the workbook and the summary with the counts.

**Your notes are not saved as a file.**

Type this:

```text
Suggest plan and IRAD changes from the attached plan export and IRAD log and these notes. Meeting name: Design catch-up. Meeting date: 16 December 2026. Notes: The process guide slips to 22 January 2027.
```

You get both files. With the made-up sample plan, this point is on the To check sheet, because the notes give no row number and no full task name. The task Publish process guide is among the possible matches.

**You have no IRAD log and only want plan changes.**

Type this:

```text
Suggest plan changes only, with no IRAD log, from the attached meeting notes and plan export.
```

You get both files with plan changes and new tasks. Any risks and decisions go to the To check sheet, because they cannot be compared with a log.

**You are not sure what to supply.**

Type this:

```text
What do you need to suggest plan and IRAD changes from meeting notes?
```

The agent tells you which documents and details it needs.

**You have approved the list and ask for the update.**

Type this:

```text
The list is approved. Update the plan and the IRAD log.
```

The agent says it cannot change either file and points you to the workbook. A person enters the approved lines.

**Options you can ask for**

- **Plan changes only.** Say that you want plan changes alone and the agent goes on without an IRAD log.

  Type this:

  ```text
  I only want plan changes. Go on without the IRAD log.
  ```

- **Add more notes.** Send further notes in the same chat and the agent builds both files again. Approve marks you made in an earlier copy are not carried over.

  Type this:

  ```text
  Here are the notes from one more meeting. Add them and build the files again.
  ```

- **Day first or month first.** A date in figures, such as 03/04/2027, can be read two ways, so it goes to the To check sheet. Tell the agent the order if you know it. The order is used for the notes, the plan and the log alike.

  Type this:

  ```text
  Dates in figures are written day first in all of these files.
  ```

- **Name a column.** The agent finds columns by their headings. If yours are unusual, say which heading is which.

  Type this:

  ```text
  In the plan, the end date is in the column called Target date.
  ```

- **Several meetings in one file.** One file can hold the notes of more than one meeting. Tell the agent the name and date of each and where each one starts.

  Type this:

  ```text
  This file holds two meetings. The first is Design review and the second, which starts at the heading Testing, is Testing catch-up. Both were on 17 December 2026.
  ```

- **Ask about the results.** You can ask a question about the list and the agent answers from the files it built.

  Type this:

  ```text
  Why is row 5 on the To check sheet?
  ```

## 9. If something goes wrong

| What you see | Likely reason | What to do |
|---|---|---|
| The agent asks for files and produces nothing. | The notes, the plan export, the IRAD log, or a meeting name or date is missing. | Supply everything it lists. If you do not want log suggestions, say that you want plan changes only. |
| The agent cannot open your folder or load a file. | It has no access to the folder, or it can see the file but not load it. | Attach the files in the chat. If folder links never work, ask your administrator whether SharePoint and OneDrive is turned on for the agent. |
| A notes file is named as not read. | It is a type the agent cannot read, such as a OneNote section file. | Export the page as Word, or paste the text in the chat with the meeting name and date. |
| The agent asks which column to use. | It could not find a column it needs by its heading. | Tell it the exact heading, for example the one that holds the end date. |
| A clear change is on the To check sheet. | The notes did not give the row number, the entry ID or the full name, or the date had no year or could be read two ways. | Read the What to check column and settle the line yourself. In future notes, write the row number or ID and the full date. |
| A point you expected is not on any sheet. | It may be a progress figure or general discussion, which the agent does not include, or it may have been missed. | Check the Left out and Notes read sheets, then compare with your notes. Tell the agent which point is missing and ask it to build the files again. |
| You receive an HTML file instead of Excel or Word. | The agent could not make that file type at the time, so it wrote the same content as HTML. | Read the reason in the reply and use the HTML file. |
| No files come back at all. | The agent could not build them. It will say why, and it will not list suggestions from memory. | Ask your administrator to check that Code interpreter is turned on, then try again. |
| Your Approve marks are gone. | The files were built again after more notes were added. Marks are not carried over from an earlier copy. | Keep your earlier copy and enter the marks again in the new workbook. Add all notes before you start approving. |

## 10. Limits to know about

- The agent prepares suggestions only. It cannot change the plan or the IRAD log, send messages, run on a schedule, or read a mailbox or a calendar.
- Only dates are proposed for rows already in the plan. If the notes also give an owner or a status for that row, the line goes to the To check sheet.
- Word, text, Markdown and HTML notes are read directly. PDF notes and pasted notes are first copied as text by the agent, and the setup sheet asks for a test that this copying is word for word.
- For PDF notes, the workbook tells the reviewer to compare the quoted words with the PDF. Export notes as Word when you can.
- OneNote section files are not supported.
- The kit includes made-up sample files and test requests for your administrator to run. It does not record the results of tests on real project files.

## 11. Review checklist

- [ ] The Summary sheet names the right plan export and IRAD log.
- [ ] Every meeting is listed with the right name and date.
- [ ] The Notes read sheet shows no file that was missed.
- [ ] Every line on the To check sheet has been settled by a person.
- [ ] The words in the notes support each change you approve.
- [ ] New items are not already in the plan or the log.
- [ ] Quotes from PDF notes have been compared with the PDF.
- [ ] Every suggestion has Yes or No in the Approve column.

**What happens next**

- Share the Word summary with the project management team if they need the overview.
- A person enters the lines marked Yes in the project plan and the IRAD log.
- Find the missing owners and dates for new items before you add them.
- Keep the approved workbook, because it shows the meeting and the words behind each change.
- Take a fresh export of the plan and the log before the next run, so the current values are right.

## 12. Set-up and words used

This guide is for people who use the agent. Creating the agent in Copilot is a separate, one-time job for an administrator. These files in the agent's kit cover it.

| File in the kit | What it is for |
|---|---|
| `kit/agent-setup.md` | The setup sheet: how to create the agent, the text to paste, the settings to turn on and the test requests to run. |
| `kit/agent-instructions.md` | The instructions to paste into the agent. Its Settings section says where the project files are kept, so edit it when the project changes. |
| `kit/meeting-notes-to-plan-copilot-skill.zip` | The file to upload when the agent is made in Agent Builder or Copilot Studio. |
| `kit/meeting-notes-to-plan-app-package.zip` | The whole agent as one package, for an administrator who uploads it that way instead. |
| `sample` | Made-up notes, a plan export and an IRAD log for the test requests, with an example of both output files. |

**Words used in the output**

- **IRAD log:** The programme's log of issues, risks, actions and decisions.
- **Plan export:** A copy of the project plan saved as an Excel or CSV file.
- **Row:** The number of a task in the plan export, counted from the first row under the headings. It is not the Excel row number.
- **Entry:** One line in the IRAD log, usually known by its ID, such as R-03.
- **Words in the notes:** The exact words from the meeting notes that a suggestion rests on.
- **Matched by:** How the agent found the row or entry: by row number, entry ID, full task name or full entry description.
- **Run date:** The date the list is made for. It is today's date unless you say otherwise, and it is in both file names.
- **Summary row:** A plan row with other tasks beneath it. A change to one goes to the To check sheet.

---

**Always review before use.** The agent prepares a draft for a person to check. It does not replace that check, and it does not change any plan, backlog, specification or system by itself.
