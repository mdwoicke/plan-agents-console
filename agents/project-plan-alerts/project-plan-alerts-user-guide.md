# Project Plan Alerts: user guide

It turns the latest Excel export of your project plan into a daily list of overdue and in-progress tasks, with a message ready to send to each workstream.  
For: Project managers and the project management team who chase task owners for plan updates.  
AGT-04, issued 31 December 2026, version 1

## 1. What it does

You give the agent the latest Excel export of the project plan. It checks every row and finds the tasks that are overdue and the tasks that are in progress, sorted by workstream.

You get back four files: an Excel workbook, a messages page you can copy from, a send list file and a Word summary for the project management team. Each workstream gets one message that asks its members for an update.

The agent prepares the messages. It does not send them. You send them by hand, or you save the send list file in the send folder if your organisation has set up the email flow.

A project manager must review the pack before any message goes out.

**Use it when**

- You want today's overdue and in-progress tasks, grouped by workstream.
- You need to ask task owners for an update and want the wording ready to send.
- You want alerts for one workstream only.
- You want to see what was overdue or in progress as of another date.
- You want a short Word summary of plan status for the project management team.
- You want to find plan rows with a blank date, a blank percent or no owner.

**It is not for**

- It does not send email or post to Teams.
- It does not run on a schedule. A person starts it each time.
- It does not read replies.
- It does not change the project plan. You make corrections in the plan yourself.
- It does not prepare anything without a plan export.

## 2. Before you start

| You need | Detail |
|---|---|
| Access to the agent | Your administrator sets up the agent and shares it with you in Copilot. |
| File reading switched on | Your administrator must turn on Code interpreter for the agent. It needs this to read the export and build the files. |
| SharePoint and OneDrive switched on | Your administrator must turn this on so that the agent can open the Project Plan folder and look for a missing roster. |
| A fresh plan export | Export the whole plan to Excel, not a filtered view, and save it in the Project Plan folder. Keep the section rows so that the agent can tell which workstream each task belongs to. |
| A roster | Keep a sheet with a Name column and an Email column in the same folder, plus the project management addresses to copy. Without it, messages list people by name with no addresses. |
| The right workstreams in the settings | The agent's settings list the workstreams and the plan sections that belong to each. Ask your administrator to update them when the project changes. |

## 3. What to give it

| Document | What it is used for | File types | Needed | Tips |
|---|---|---|---|---|
| Project plan export | The export of the project plan, with task, start date, end date, percent complete and owner. | Excel (.xlsx) or CSV | Required | Give a folder link or attach the file. In a folder, the agent uses the most recently saved export and ignores files whose names start with plan-alerts. |
| Team roster | The email address for each name in the plan, and the project management addresses to copy. | Excel (.xlsx) or CSV | Optional | Spell each name the same way as the plan does, so that the agent can match it. |
| Message example | A reminder message that people already respond to. The agent uses it for the wording. | Word, PDF, Outlook message (.msg) or text | Optional | Without one, the agent uses its standard wording. |

## 4. How to run it, step by step

1. **Save today's plan export.** Export the whole plan to Excel and save it in the Project Plan folder, next to the roster.

2. **Ask for today's alerts.** Open the agent in Copilot, choose Run today's alerts and add your folder link. If a default folder has been set up for the agent, you do not need to give a link.

Type this:

```text
Run today's plan alerts from the latest export in this folder: <paste the folder link or path>
```

3. **Answer the agent's questions.** The agent says which export it used and when it was saved. It asks you if the export was saved before today, if two exports were saved today, or if a column or workstream cannot be found. It asks once for anything missing, such as the roster. You can add the file, attach it, or tell the agent to go on without it.

Type this:

```text
Continue without
```

4. **Check the set-up it states.** The agent states the run date, the sheet, the columns it used and how it found each workstream. It goes straight on unless something is unclear, so read these lines and correct anything that is wrong.

5. **Download the four files.** The reply has a download link for each file. It also gives the overdue and in-progress counts for each workstream, the number of rows on the exceptions list and anyone with no email address. It ends by saying that nothing has been sent.

6. **Check the Exceptions sheet.** Open the workbook and read the Exceptions sheet first. If something is wrong in the plan, fix it in the plan, export it again and run the agent again.

7. **Send the messages yourself.** Open the messages file in a browser. For each workstream, copy from the greeting to the sign-off into a new email, add the subject and recipients shown above it, and send. If your organisation has set up the email flow, save the send list file in the send folder instead. Use one way or the other, not both.

## 5. What you get back

### `plan-alerts-<date>.xlsx` (Excel)

The full list of flagged tasks, the messages and the rows to check.

| Part | What it shows |
|---|---|
| Summary | The export used, when it was saved, the run date, the number of overdue and in-progress tasks, the messages to send, the rows to check and the rules as applied. |
| One sheet per workstream, named after it | The flagged tasks with Bucket, Row, Task, Section, Owner, Start, End, Complete and Due. Overdue tasks come first, with the longest overdue at the top. |
| Send list | One row per workstream: whether a message is needed, the addresses and names, who has no address, who is copied, the subject, the counts, the message and the short chat message. |
| Exceptions | Rows that could not be checked cleanly, with Row, Task or section, Workstream, Owner and What to check. It also lists any workstream section that was not found in the plan. |
| Other sections | Plan sections with overdue or in-progress tasks that belong to no workstream in this run, with counts. This sheet appears only when there are any. |

### `plan-alerts-<date>-messages.html` (HTML)

One message per workstream, ready to copy into an email.

| Part | What it shows |
|---|---|
| Subject, To, To, by name and Cc | The details to put in the email. A No address for line appears when some people have no known address. |
| Overdue | A table with Row, Task, Owner, End, Complete and Due, and a request for an update today and any blocker. |
| In progress | The same columns, and a request for the new percent complete and any risk to the end date. |
| Short version for a Teams chat | A few lines with the counts and the overdue row numbers. You post it yourself. |

### `plan-alerts-<date>-send-list.json` (Text)

The same messages in the form the email flow reads. It is not meant for people to read.



### `plan-alerts-<date>-summary.docx` (Word)

A summary to share with the project management team.

| Part | What it shows |
|---|---|
| Summary | The totals, and a table of overdue tasks, in-progress tasks, people and people with no address for each workstream. |
| One section per workstream, named after it | The people in the workstream, then its overdue and in-progress tasks. It shows the first 25 of each. |
| Rows to check in the plan | The rows that could not be checked cleanly and how each was treated. It shows the first 40, and appears only when there are any. |
| Sections outside the listed workstreams | Sections with flagged tasks for which no message was prepared. It appears only when there are any. |

## 6. How to read and review the output

- **Start with the Summary sheet.** Check that the plan export, the saved date and the As of date are the ones you expect. If any of them is wrong, do not use the pack.
- **Read the Exceptions next.** Each row says what to check and how the agent treated it. For example, a blank percent is treated as 0%, and a task with no owner is put to the whole workstream. Decide whether the plan needs fixing before you send.
- **What Overdue means.** The task is under 100% complete and its end date is before the run date. A task due on the run date is not overdue and shows as Due today.
- **What In progress means.** The task is under 100% complete, its start date is on or before the run date, and it is not overdue. A task at 0% is listed too if its start date has arrived.
- **Look for people with no address.** In the Send list sheet, read the No address for column. These people will not get the message unless you add their address.
- **Check the Send column.** Yes means the workstream has flagged tasks and needs a message. No message needed means it has none.
- **Check for sections left out.** The Other sections sheet lists parts of the plan that no workstream covers. No message is prepared for them, so decide who should chase those tasks.
- **Be wary of a workstream with nothing.** If a workstream has no tasks and no people, its section name probably does not match the plan. Look for it on the Exceptions sheet.

## 7. The rules it follows

| Rule | What the agent does |
|---|---|
| Nothing is sent | The agent never sends an email or posts to Teams. If you ask it to send, it says it cannot and points you to the messages file. |
| Every row is checked | The two alert rules are applied to every row of the export. A row that cannot be checked cleanly is never dropped without a note. It goes on the exceptions list. |
| Each task is listed once | A task that meets both rules is listed as overdue only. Overdue tasks come first. |
| Only tasks are listed | Summary rows with tasks beneath them are not listed. A person named on a workstream's summary row still receives its message. |
| One message per workstream | Everyone named on any task in a workstream is listed on that workstream's message. |
| Row numbers are always shown | Every task line has its row number, and the message asks people to quote it when they reply. |
| No guessed addresses | The agent never guesses an email address or builds one from a name. |
| Nothing is invented | Task names, owners and dates are copied exactly as the export has them. The agent never makes up a task, date, percentage or name. |
| It asks before using a file it finds | If it finds a likely roster elsewhere in your SharePoint or OneDrive, it tells you the name, location and date and asks before using it. |

## 8. Examples

**You start the day with a fresh export in the folder.**

Type this:

```text
Run today's plan alerts from the latest export in this folder: <paste the folder link or path>
```

The agent names the export and its saved date, states the run date and columns, and returns the four files with counts by workstream.

**You have the export on your computer, or the agent cannot load it from the folder.**

Type this:

```text
Run plan alerts from the plan export I have attached.
```

You get the same four files, built from the attached export.

**You only need to chase one team.**

Type this:

```text
Run plan alerts for Configuration only, from the latest export in this folder: <paste the folder link or path>
```

The four files cover that workstream only.

**You want the position as of a different date.**

Type this:

```text
Run plan alerts as of 16 December 2026 from the latest export in this folder: <paste the folder link or path>
```

The rules are applied to the latest export as of that date, and the date appears in the file names.

**You are new to the agent.**

Type this:

```text
What do you need to run the project plan alerts?
```

The agent tells you what it needs, such as the plan export and the roster.

**Options you can ask for**

- **One workstream only.** The agent runs only the workstream you name.

  Type this:

  ```text
  Run plan alerts for <workstream> only, from the latest export in this folder: <paste the folder link or path>
  ```

- **Another run date.** The agent uses today's date unless you give another one.

  Type this:

  ```text
  Run plan alerts as of <date> from the latest export in this folder: <paste the folder link or path>
  ```

- **Other workstreams or sections.** You can name different workstreams or plan sections in your request. The agent uses them for that run only.

  Type this:

  ```text
  Run today's plan alerts. For this run, use these workstreams and plan sections: <list them>
  ```

- **Your own message wording.** Attach a reminder message your team already responds to, and the agent uses it for the wording. The messages still ask for the same updates.

  Type this:

  ```text
  Run plan alerts from the attached export, and use the attached reminder message for the wording.
  ```

- **Questions about the results.** After a run, you can ask about the results. The agent answers from the files it built.

  Type this:

  ```text
  Which tasks in Configuration are overdue?
  ```

- **Email flow.** This is a separate Power Automate flow that your organisation may set up. When you save the send list file in the send folder, the flow sends one email per workstream. It skips a workstream with no flagged tasks or with no known address. Saving the file is what sends the emails, so review the pack first.

- **Copilot Studio version.** This is a separate version of the agent that can send. A person still starts it, and it does not run on a schedule. It builds the same pack, then asks before it puts each message in your Outlook as a draft, and asks again before it sends the drafts from your mailbox. It starts in test mode, where every email goes only to you. Do not use it together with the email flow, or people will receive each alert twice.

  Type this:

  ```text
  Prepare the emails as drafts
  ```

## 9. If something goes wrong

| What you see | Likely reason | What to do |
|---|---|---|
| The agent asks for a folder or an export and produces nothing. | You gave no folder or file, and no default folder is set or it could not be opened. | Paste the folder link or attach the export. |
| The agent can see the export but cannot load it. | The file could not be loaded from the folder. | Attach the export in the chat. |
| The agent says the export was saved before today. | No new export has been saved in the folder. | Save a new export and ask again, or tell the agent to go on with the older one. |
| The agent says a column cannot be found. | The headings in the export are not ones it recognises. | Tell it which heading holds the task, start date, end date, percent complete or owner. |
| The agent asks who is in each workstream. | The export has no section rows and no workstream column. | Export the whole plan with its section rows, or list the people in each workstream. |
| A workstream shows no tasks and no people. | Its section name probably does not match the plan. | Check the Exceptions sheet and give the agent the section name as the plan spells it. |
| Messages have names but no email addresses. | There is no roster, or some names are not in it. | Add the names and addresses to the roster and run again. You can also give the addresses in the chat. |
| Row numbers do not match the plan. | The export was a filtered view. Row numbers count from the first row under the headings of the export. | Export the whole plan and run again. |
| The workbook or the summary comes back as an HTML file. | The tool that builds the Excel or Word file was not available. | Use the HTML file, which opens in a browser. Tell your administrator if it keeps happening. |

## 10. Limits to know about

- The agent does not send email, post to Teams, run on a schedule, read replies or change the plan.
- The results are only as good as the export. A plan that is out of date gives alerts that are out of date.
- Row numbers match the plan's own row numbers only when the whole plan is exported.
- The Word summary shows only the first 25 tasks in each list and the first 40 rows to check. The workbook has them all.
- The setup notes say that the email flow has not been built or run in your organisation. It must be tested in test mode before real use.
- The setup notes say that the Copilot Studio version has not been run in Copilot Studio. Its drafts must be compared with the messages file before anyone relies on it, because a long message could be shortened or altered.

## 11. Review checklist

- [ ] The export named in the reply is the right one and was saved today.
- [ ] The As of date is correct.
- [ ] Every workstream you expect is there, with believable counts.
- [ ] You have read the Exceptions sheet and fixed what is wrong in the plan.
- [ ] You have looked at the Other sections sheet, if there is one.
- [ ] You know who has no email address and how you will reach them.
- [ ] The recipients and the people copied are right on each message.
- [ ] Today's messages have not already been sent by someone else.

**What happens next**

- Send one message per workstream and copy the project management team, or save the send list file in the send folder if the email flow is set up.
- Share the Word summary with the project management team.
- Replies go to whoever the email came from, and they should quote the row number of each task.
- Update the plan yourself from the replies, because this agent does not read them.
- Export the plan again before the next run, so that the new alerts reflect the updates.

## 12. Set-up and words used

This guide is for people who use the agent. Creating the agent in Copilot is a separate, one-time job for an administrator. These files in the agent's kit cover it.

| File in the kit | What it is for |
|---|---|
| `kit/agent-setup.md` | The setup sheet for the agent in Copilot, with the switches to turn on and the tests to run. |
| `kit/agent-instructions.md` | The agent's instructions, including the settings for the folder, roster, workstreams, people copied and send folder. |
| `kit/email-flow-setup.md` | How to build and test the optional Power Automate flow that sends the emails. |
| `kit/copilot-studio/copilot-studio-setup.md` | How to set up and test the separate Copilot Studio version, which drafts and sends emails after you approve them. |
| `kit/copilot-studio/agent-instructions-studio.md` | The instructions for the Copilot Studio version, including its test mode setting. |

**Words used in the output**

- **Run date:** The date the tasks are checked against. It is today unless you give another date, and the files show it as As of.
- **Workstream:** A team or area of the project. Each one is linked to one or more sections of the plan.
- **Bucket:** The column that says whether a task is Overdue or In progress.
- **Due:** How late a task is, or how many days are left, for example 5 days late, Due today or Due in 6 days.
- **Row:** The task's row number, counted from the first row under the headings of the export.
- **Exception:** A row that could not be checked cleanly, or a section name that was not found in the plan.
- **Roster:** The file that gives the email address for each name in the plan.
- **Send list:** The list of messages with their recipients. It is a sheet in the workbook for you to review, and a separate file for the email flow.

---

**Always review before use.** The agent prepares a draft for a person to check. It does not replace that check, and it does not change any plan, backlog, specification or system by itself.
