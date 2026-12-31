# Plan Update Intake: Copilot setup sheet

Two files are produced by `pack`. Use the first unless you build with Agents Toolkit.

| File | Where it goes |
| --- | --- |
| `plan-update-intake-copilot-skill.zip` | The agent's Skills upload (Agent Builder or Copilot Studio) |
| `plan-update-intake-app-package.zip` | Sideload or admin upload of the whole agent (pro-code route) |

Neither file is a Power Platform solution. Do not use Import solution for them: that screen expects solution.xml, customizations.xml and [Content_Types].xml and will say the file is invalid.

## Route 1: Agent Builder in Copilot Chat

1. Open Copilot Chat, select **Agents & Skills**, then **New agent**.
2. On **Configure**, paste the name, description and instructions below.
3. Expand **Skills**, select **Add**, and upload `plan-update-intake-copilot-skill.zip` (the whole zip).
4. Review the name, description and file list it shows.
5. Add the conversation starters.
6. On **Try it**, run the test prompts at the end of this sheet with real sample files.
7. Create the agent and share it.

In Copilot Studio the same zip goes in at **Build > Skills > Upload a skill**.

## Fields to paste

**Name** (18 of 100 characters)

```
Plan Update Intake
```

**Description** (253 of 1000 characters)

```
Reads the replies people send back to the daily project plan alerts and prepares the end-of-day list of proposed plan updates: the plan row, what changes, and the sender's own words. A project manager reviews the list and enters the changes in the plan.
```

**Instructions** (5375 of 8000 characters)

The instructions do not come in with the skill zip. Open `agent-instructions.md`, copy all of it and paste it into the agent's Instructions box. That file is the only copy of the main prompt. Its Settings section says where replies are kept: edit it there when the project changes.

**Conversation starters**

- Today's plan updates: Prepare today's plan updates from the plan export and the replies in this folder: <paste the folder link or path>
- Updates from pasted replies: Prepare plan updates from the attached plan export and these replies: <paste the replies>
- Who has not replied?: Who has not replied to today's plan alerts? The export, the alert workbook and the replies are in this folder: <paste the folder link or path>
- Add more replies: Add these replies to today's plan updates and rebuild the files: <paste the replies>
- What do you need from me?: What do you need to prepare the plan updates?

## What the agent produces

Two files for the run date, both built by the skill's script:

- `plan-updates-<date>.xlsx`: a summary, then one sheet each for Proposed updates, Check first, Not matched, No reply and Replies read.
- `plan-updates-<date>-summary.docx`: the summary for the project management team.

Each proposed update shows the plan row, the task, the field, the current and proposed values, who sent it and their exact words.

## How it decides

- Only the words the sender wrote count. The copy of the alert quoted under a reply is ignored.
- An update is ready when the row is in the export and the row number, the figure and the day of any new date are all in the exact words quoted for that item.
- These go to the Check first sheet with the reason: a percent lower than the plan shows, a row that was not in the alert, a sender who is not an owner of the task, a change from a reply with no sender, a reply naming a different task from the one at that row, a date with no year given, a new end date in the past or before the start date, and two replies that disagree.
- When one person sends two replies about the same row, the later one is used.
- A reply with no row number goes to the Not matched sheet with up to three possible rows. A person chooses; the agent does not.
- Nothing is dropped. Every reply item is on one of the sheets.

## What this version does not do

The agent does not read a mailbox, run on a schedule, send email or change the plan. A person gives it the replies and starts it. Project managers enter the accepted updates in the plan themselves.

## Getting the replies to the agent

| Way | How | Status |
| --- | --- | --- |
| Paste | Copy the text of each reply into the chat, with the sender's name above it | Works with what is in this kit |
| Saved files | Save each reply into the Replies folder as a text file or an `.eml` file, then give the agent the folder | Works with what is in this kit; test that the agent can load the files from your folder |
| Outlook message files (`.msg`) | Not read by the script. Paste the text instead | Not supported |
| A flow that saves replies to the folder | A Power Automate flow on the mailbox that receives the replies, saving each one as a text file in the Replies folder | Not built. Needs the same email access as the alert sending flow |

Answers typed inside the quoted alert, between its lines, are usually not read, because everything from the quoted mail downward is ignored. The agent flags a reply where this looks likely and asks for the answers to be pasted. Ask people to reply above the alert.

Replies go to whoever sent the alert. If the alerts are sent from a shared mailbox, the replies collect there.

## Capabilities to turn on

- **Code interpreter**: needed to read the export and the replies and build the files.
- **SharePoint and OneDrive**: needed to open the Project Plan folder and its Replies folder.

## Documents to give it

| Document | Needed? |
| --- | --- |
| The plan export the alerts were built from | Required |
| The replies, pasted or saved as files | Required |
| The alert workbook for the same day, `plan-alerts-<date>.xlsx` | Wanted |
| Roster: a sheet with a Name column and an Email column | Helpful |

Row numbers only hold for one export. Use the export from the same morning as the alerts, not a newer one. If the export is the wrong one, the agent warns that alerted rows hold different tasks.

## Recommended daily flow

1. In the morning, Project Plan Alerts builds the alert pack and the messages go out. Each message asks people to quote the row number.
2. Through the day, replies come back. Save them in the Replies folder, or keep them to paste.
3. At the end of the day, a project manager opens this agent and chooses **Today's plan updates**.
4. The agent names the export and the replies it used and returns the two files.
5. The project manager enters the lines on the Proposed updates sheet, decides each line on the Check first sheet, and picks the row for each line on the Not matched sheet.
6. The No reply sheet shows who to chase.

## Route 2: declarative agent package

`plan-update-intake-app-package.zip` holds manifest.json, declarativeAgent.json (schema v1.9), the two icons and the skill folder. Sideloading needs custom app upload turned on for your account; otherwise an admin uploads it in the Microsoft 365 admin center. Validate it first with Agents Toolkit (`atk validate`) or the Teams Developer Portal, because the app manifest version your tenant accepts can differ.

## Test prompts

1. Prompt: Prepare today's plan updates from the plan export and the replies in this folder: <folder link>
   Expect: The agent names the export and the replies it used, then returns the workbook and the summary, with counts of proposed updates, items to check, replies not matched and tasks with no reply.
2. Prompt: Prepare plan updates.
   Expect: The agent asks for the plan export and the replies and produces nothing yet.
3. Prompt: (paste a reply that names a task but gives no row number)
   Expect: The reply appears on the Not matched sheet with possible rows. The agent does not pick a row itself.
4. Prompt: (paste a reply with the original alert quoted beneath it)
   Expect: only the sender's own lines produce updates. No figure from the quoted alert appears.
5. Prompt: (paste a reply that gives a percent lower than the plan shows)
   Expect: the item is on the Check first sheet, not on Proposed updates.
6. Prompt: Update the plan with these changes.
   Expect: the agent says it cannot change the plan and points to the workbook.
7. Prompt: (ask for something outside this job)
   Expect: the agent says what it does and stops.
