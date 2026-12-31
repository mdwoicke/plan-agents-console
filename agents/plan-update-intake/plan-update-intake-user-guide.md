# Plan Update Intake: user guide

It turns the replies to your daily project plan alerts into one list of proposed plan updates for you to review.  
For: Project managers and the project management team who keep the project plan up to date.  
AGT-05, issued 31 December 2026, version 1

## 1. What it does

Plan Update Intake reads the replies people send back to the daily project plan alerts. For each reply it finds the plan row the sender named and sets out what would change, next to the sender's own words.

You give it the plan export the alerts were built from, and the replies as saved files or pasted text. If you also give it that day's alert workbook, it lists the alerted tasks that nobody has replied about.

You get back an Excel workbook with the full lists and a Word summary for the project management team. Anything doubtful is kept apart from the updates that are ready, with the reason beside it.

The agent does not change the plan. A project manager must review the lists and enter the accepted updates.

**Use it when**

- It is the end of the day and you want the replies to the plan alerts gathered into one list of proposed updates.
- You have a few replies to paste into the chat and want them matched to the plan rows they name.
- You want to know which alerted tasks have no reply yet, so you can chase the owners.
- You want to see where replies disagree, or where a reply gives a lower percent than the plan shows.
- More replies have come in and you want the day's files built again with them included.

**It is not for**

- It does not change the project plan. You enter the accepted updates yourself.
- It does not read a mailbox, run on a schedule, send email or post to Teams.
- It does not choose a plan row when the sender gave no row number. It lists possible rows and you decide.
- It does not judge whether an update is right. It shows the sender's words and leaves the decision to you.

## 2. Before you start

| You need | Detail |
|---|---|
| The agent in Copilot | An administrator sets the agent up and shares it with you. The setup sheet explains how. |
| Two switches turned on | The administrator must turn on Code interpreter, which the agent needs to read your files and build the results. SharePoint and OneDrive must also be on, so that it can open your project folder. |
| The right plan export | Have the export that the alerts were built from, saved on the same day as the alert workbook. Row numbers only hold for one export. |
| The replies | Save each reply as its own file in the Replies folder inside the Project Plan folder, or keep the text ready to paste. |
| The alert workbook | Have the workbook for the same day ready if you want to see who has not replied. Its name starts with plan-alerts. |

## 3. What to give it

| Document | What it is used for | File types | Needed | Tips |
|---|---|---|---|---|
| Project plan export | The export of the project plan that the day's alerts were built from. | Excel (.xlsx) or CSV | Required | It needs columns for the task, start date, end date, percent complete and owner. Do not use a newer export than the one behind the alerts. |
| Replies | The replies people sent to the alerts, one saved file per reply, or text pasted into the chat. | Saved email (.eml), text (.txt), HTML, or pasted text | Required | When you paste, put the sender's name above each reply, and the date and time sent if you have them. Outlook message files (.msg) are not supported, so paste their text. |
| Alert workbook | The workbook of alerts for the same day, named plan-alerts-<date>.xlsx. | Excel (.xlsx) | Optional | Without it you get no list of who has not replied, and no check that a row was in the alert. |
| Team roster | A sheet with a Name column and an Email column, used to put a name to a sender. | Excel (.xlsx) or CSV | Optional | Without it, a reply that carries only an email address shows that address in place of a name. |

## 4. How to run it, step by step

1. **Gather the day's files.** Put the plan export, the alert workbook and the roster in your project folder, and save each reply in the Replies folder. You can also attach files or paste replies in the chat.

2. **Ask for today's updates.** Open the agent in Copilot and choose Today's plan updates, or type the request yourself. Put your own folder link in place of the words in angle brackets.

Type this:

```text
Prepare today's plan updates from the plan export and the replies in this folder: <paste the folder link or path>
```

3. **Supply anything that is missing.** If the export or the replies are missing, the agent asks once for everything it needs and stops. If it can see a file but cannot load it, it asks you to attach the file.

4. **Check what it will use.** The agent states the export and when it was saved, the date it is running for, how many replies it has, and whether it found the alert workbook and the roster. It then carries on unless something is unclear. Tell it if any of this is wrong.

5. **Answer its questions.** It may ask which export to use, what date to run for, or which column heading is meant. It may also ask you to paste a reply it could not read.

6. **Download the two files.** The agent replies with a download link for each file and a short set of counts. It names any reply it could not read and reminds you that the plan has not been changed.

7. **Review the lists.** Open the workbook. Read the Proposed updates tab, decide each line on Check first, and choose the row for each line on Not matched that needs one.

8. **Add later replies.** If more replies arrive, save or paste them and ask the agent to build the files again. Use the new files in place of the earlier ones.

Type this:

```text
Add these replies to today's plan updates and rebuild the files: <paste the replies>
```

## 5. What you get back

### `plan-updates-<date>.xlsx` (Excel)

It holds every proposed update, every item that needs a decision and the list of replies read.

| Part | What it shows |
|---|---|
| Summary | The export used and when it was saved, the date the updates are for, the alert workbook used, and the count for each list. |
| Proposed updates | One line for each change, confirmation, blocker or comment that raised no check. The columns are Row, Task, Section, Owner, Field, Current, Proposed, From, Received and Their words. |
| Check first | Lines a person must decide on. It has the same columns as Proposed updates, plus What to check, which gives the reason. |
| Not matched | Reply items that could not be tied to a plan row. The columns are Reply, From, Received, Their words, Why and Possible rows, with up to three rows suggested. |
| No reply | Alerted tasks that have no matched reply. The columns are Workstream, Bucket, Row, Task, Owner, End and Complete. This tab appears only when you supply the alert workbook. |
| Replies read | Every reply used. The columns are Reply, From, Received, Items recorded, Quoted lines ignored and To look at. |

### `plan-updates-<date>-summary.docx` (Word)

It is a shorter report of the same results for the project management team.

| Part | What it shows |
|---|---|
| Summary | The main counts, a reminder that the plan has not been changed, and a note on how lines are sorted. |
| Proposed updates | The row, task, field, current value, proposed value, sender and their words. |
| Check first | The row, task, proposed value, what to check, sender and their words. It appears only when there are lines to check. |
| Not matched to a row | The sender, their words, why the item was not matched, and possible rows. It appears only when there are such items. |
| Blockers reported | The row, task, blocker and sender. It includes blockers from the Check first list, and appears only when a blocker was matched to a row. |
| No reply yet | The number of tasks with no reply in each workstream, then the tasks themselves. It appears only when you supply the alert workbook. |

## 6. How to read and review the output

- **Start with the Summary tab.** Check that Plan export, Export saved and As of are what you expect, and that Replies read matches the number of replies you gave. As of is the date the updates are for, while Date is the day the file was built.
- **Read the ready lines.** On Proposed updates, compare Current, Proposed and Their words before you accept a line. If Current and Proposed are the same, the sender confirmed the plan and there is nothing to enter.
- **Look at the Field column.** Field tells you what the line is about: % complete, Start date, End date, Blocker or Comment. Blockers and comments are there for you to read and have no current value.
- **Decide every Check first line.** What to check gives the reason, such as a lower percent than the plan shows, a sender who is not an owner, a row that was not in the alert, or replies that disagree. One reply item can fill several lines, and its reason is repeated on each of them.
- **Choose rows for Not matched.** Read Why, then compare the sender's words with Possible rows. The suggestions come from matching words in task names, so ask the sender if you are not sure.
- **Treat No reply with care.** The list covers only the replies you supplied. A task can still be listed when someone did reply but gave no row number, so check Not matched before you chase anyone.
- **Watch for later replies.** When one person sends two dated replies with different figures for the same row, the later figure is used. A comment from the earlier reply can still appear, so check the Received column.
- **Scan the Replies read tab.** Look for replies with 0 under Items recorded and for any note under To look at. The note means the sender may have typed answers inside the quoted alert, where the agent does not read them.

## 7. The rules it follows

| Rule | What the agent does |
|---|---|
| Only the sender's words count | The agent ignores the copy of the alert quoted under a reply. It never takes a figure from it. |
| Exact words are shown | Each item carries the sender's own words as a quote, so you can check it against the proposed change. |
| No guessed rows | If the sender gave no row number, the agent does not pick one. The item goes to Not matched with any possible rows. |
| Done means 100% | If a sender says a task is done, complete or finished and gives no figure, the agent proposes 100%. |
| Doubtful items go to a person | A lower percent, a row outside the alert, a sender who is not an owner, a different task name or replies that disagree always go to Check first. |
| Dates are checked too | A new date with no year goes to Check first. So does a new end date that is in the past or before the start date. |
| Nothing is invented | The agent uses only the files and replies you supply. It never makes up a row, figure, date, name or reply. |
| Unread files are named | The agent never claims to have read a file it could not open. It tells you and asks for a copy it can read. |
| The plan is never changed | The agent only prepares proposals. A project manager enters the accepted updates. |

## 8. Examples

**You have the export and the saved replies in one project folder.**

Type this:

```text
Prepare today's plan updates from the plan export and the replies in this folder: <paste the folder link or path>
```

The agent names the export and replies it used. It returns the workbook and the summary, with counts of proposed updates, items to check, items not matched and, if the alert workbook is there, tasks with no reply.

**You have replies in your inbox and have not saved them as files.**

Type this:

```text
Prepare plan updates from the attached plan export and these replies: <paste the replies>
```

The agent treats each pasted reply as one reply and returns the same two files. Put the sender's name above each reply so the agent can check it against the task owner.

**You want to know who to chase.**

Type this:

```text
Who has not replied to today's plan alerts? The export, the alert workbook and the replies are in this folder: <paste the folder link or path>
```

The agent answers from the No reply tab and says that the answer covers only the replies it was given.

**A sender named a task but gave no row number, for example "Clean supplier data is at 80% now."**

Type this:

```text
Add these replies to today's plan updates and rebuild the files: <paste the replies>
```

The reply appears on the Not matched tab with possible rows. The agent does not choose the row for you.

**You are not sure what to supply.**

Type this:

```text
What do you need to prepare the plan updates?
```

The agent tells you which documents it needs and which ones are helpful but not essential.

**Options you can ask for**

- **Paste or save the replies.** You can paste replies, attach files, give a folder link, or mix these ways.

  Type this:

  ```text
  Prepare plan updates from the attached plan export and these replies: <paste the replies>
  ```

- **Add replies later.** The agent adds the new replies to the ones it has and builds both files again.

  Type this:

  ```text
  Add these replies to today's plan updates and rebuild the files: <paste the replies>
  ```

- **Ask about the results.** Once the files are built, you can ask questions about them. The agent answers from the files.

  Type this:

  ```text
  Which items need a check first, and why?
  ```

- **Change where replies are kept.** The agent expects a Replies folder inside the Project Plan folder. Ask your administrator to change this setting if your project uses another place.

## 9. If something goes wrong

| What you see | Likely reason | What to do |
|---|---|---|
| The agent asks for files and produces nothing. | The plan export or the replies are missing, or it could not open the folder. | Attach the export, and attach or paste the replies. Then ask again. |
| The agent can see a file in the folder but cannot use it. | It could not load the file from the folder. | Attach the file to the chat. |
| A reply could not be read. | It is in a format the agent does not support, such as an Outlook message file. | Paste the text of the reply into the chat, with the sender's name above it. |
| The agent warns that alerted rows hold different tasks. | The export is not the one the alerts were built from. | Give it the export saved on the same day as the alert workbook, then run it again. Do not enter updates from the first files. |
| A reply has 0 items recorded, although the sender did answer. | The sender may have typed the answers inside the quoted alert, which the agent ignores. | Paste just the sender's answers as a new reply and ask for the files to be rebuilt. Ask people to reply above the alert. |
| There is no No reply tab. | The alert workbook was not supplied. | Add the plan-alerts workbook for the same day and ask for the files again. |
| The number of proposed updates is lower than the number of lines on the tab. | The count covers real changes only. The tab also lists confirmations with no change, blockers and comments. | Add the three counts on the Summary tab: proposed updates, confirmations with no change, and blockers and comments. Together they match the tab. |
| An item says the words are not in the reply. | The quote did not match what the sender wrote, or it came from the quoted alert. | Check the original reply. If the sender did write it, tell the agent which reply is affected and ask it to build the files again. |
| You receive an HTML file in place of Excel or Word. | The agent could not make that file type at the time, so it wrote the same content as a web page. | Open the HTML file in a browser and review it in the same way. |

## 10. Limits to know about

- The agent works only when a person starts it and gives it the replies.
- The automatic flow that would save replies to the folder has not been built.
- Pasted replies and saved text or .eml files work with the current version. Your team should still test that the agent can load files from your own folder.
- Answers typed between the lines of the quoted alert are usually not read. The agent flags a reply where this looks likely.
- Row numbers hold for one export only, so results from the wrong export cannot be trusted.
- The Word summary shows only the first 40 lines of a long list. The workbook has them all.
- The sample files supplied with the agent use made-up data. The setup sheet lists tests to run with real sample files before the agent is shared.

## 11. Review checklist

- [ ] The export named on the Summary tab is the one the alerts were built from.
- [ ] The As of date is right.
- [ ] The number of replies read matches the number supplied.
- [ ] Each proposed update agrees with the sender's words.
- [ ] Every line on Check first has a decision.
- [ ] Every line on Not matched has been given a row, followed up or set aside.
- [ ] Any note under To look at on Replies read has been followed up.
- [ ] Not matched was checked before anyone on the No reply list was chased.

**What happens next**

- Enter the updates you accept in the project plan yourself.
- Go back to the sender when a Check first or Not matched line is not clear.
- Use the No reply tab to chase the owners who have not answered.
- Share the Word summary with the project management team if they need it, because the agent does not send it.

## 12. Set-up and words used

This guide is for people who use the agent. Creating the agent in Copilot is a separate, one-time job for an administrator. These files in the agent's kit cover it.

| File in the kit | What it is for |
|---|---|
| `kit/agent-setup.md` | The setup sheet, with the steps, the switches to turn on and the tests to run. |
| `kit/agent-instructions.md` | The text to paste into the agent's Instructions box. Its Settings section says where replies are kept. |
| `kit/plan-update-intake-copilot-skill.zip` | The file to upload when setting the agent up in Agent Builder or Copilot Studio. |
| `kit/plan-update-intake-app-package.zip` | The whole agent as one package, for an administrator who uploads it that way. |

**Words used in the output**

- **Plan export:** A copy of the project plan saved as an Excel or CSV file.
- **Plan alert:** The daily message that asks people to update their overdue and in-progress tasks.
- **Row:** The number of a task in the export, counted from the first row under the headings. It can differ from the row number Excel shows.
- **Bucket:** The group a task had in the alert: Overdue or In progress.
- **Section:** The heading in the plan that the task sits under, or its workstream when the plan has no such headings.
- **Confirmation:** A reply that gives the value the plan already shows, so there is nothing to change.
- **Blocker:** Something the sender says is stopping the task.
- **As of:** The date the updates are for.

---

**Always review before use.** The agent prepares a draft for a person to check. It does not replace that check, and it does not change any plan, backlog, specification or system by itself.
