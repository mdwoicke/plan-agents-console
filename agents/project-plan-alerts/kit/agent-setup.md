# Project Plan Alerts: Copilot setup sheet

Two files are produced by `pack`. Use the first unless you build with Agents Toolkit.

| File | Where it goes |
| --- | --- |
| `project-plan-alerts-copilot-skill.zip` | The agent's Skills upload (Agent Builder or Copilot Studio) |
| `project-plan-alerts-app-package.zip` | Sideload or admin upload of the whole agent (pro-code route) |

Neither file is a Power Platform solution. Do not use Import solution for them: that screen expects solution.xml, customizations.xml and [Content_Types].xml and will say the file is invalid.

## Route 1: Agent Builder in Copilot Chat

1. Open Copilot Chat, select **Agents & Skills**, then **New agent**.
2. On **Configure**, paste the name, description and instructions below.
3. Expand **Skills**, select **Add**, and upload `project-plan-alerts-copilot-skill.zip` (the whole zip).
4. Review the name, description and file list it shows.
5. Add the conversation starters.
6. On **Try it**, run the test prompts at the end of this sheet with real sample files.
7. Create the agent and share it.

In Copilot Studio the same zip goes in at **Build > Skills > Upload a skill**.

## Fields to paste

**Name** (19 of 100 characters)

```
Project Plan Alerts
```

**Description** (242 of 1000 characters)

```
Reads the latest Excel export of the project plan and prepares the daily alert pack: for each workstream, the overdue and in-progress tasks and a ready-to-send message to its members. A project manager reviews the pack and sends the messages.
```

**Instructions** (6250 of 8000 characters)

The instructions do not come in with the skill zip. Open `agent-instructions.md`, copy all of it and paste it into the agent's Instructions box. That file is the only copy of the main prompt. Its Settings section lists the default folder, the roster, the workstreams and their plan sections, who is copied and the send folder: edit it there when the project changes. `copilot-build-prompt.md` explains two prompts that collect these values and build the agent and the email flow with Copilot.

**Conversation starters**

- Run today's alerts: Run today's plan alerts from the latest export in this folder: <paste the folder link or path>
- Alerts from attached file: Run plan alerts from the plan export I have attached.
- One workstream only: Run plan alerts for <workstream> only, from the latest export in this folder: <paste the folder link or path>
- As of another date: Run plan alerts as of <date> from the latest export in this folder: <paste the folder link or path>
- What do you need from me?: What do you need to run the project plan alerts?

## What the agent produces

Four files for the run date, all built by the skill's script from the export:

- `plan-alerts-<date>.xlsx`: summary, one sheet per workstream, send list, exceptions.
- `plan-alerts-<date>-messages.html`: one ready-to-send message per workstream, with a short Teams version.
- `plan-alerts-<date>-send-list.json`: one entry per message with recipients, subject and the formatted email body. The email flow reads this file; see `email-flow-setup.md`.
- `plan-alerts-<date>-summary.docx`: the summary for the project management team.

## What this version does not do

The agent itself does not run on a schedule, send email, post to Teams, read replies or change the plan. A person starts it each morning. The emails go out either by hand or through the Power Automate flow described in `email-flow-setup.md`. See "Recommended daily flow" below.

## Capabilities to turn on

- **Code interpreter**: needed to read the export and build the files.
- **SharePoint and OneDrive**: needed to open the Project Plan folder. Do not limit it to one folder if you want the agent to look for a missing roster elsewhere; it asks before using anything it finds.

## Documents to keep in the folder

| Document | Needed? |
| --- | --- |
| The latest Excel export of the plan, saved each morning | Required |
| Roster: a sheet with a Name column and an Email column, plus the project management addresses to copy | Wanted |
| An example reminder message the team already responds to | Helpful |

Export the whole plan, not a filtered view, and keep the section rows so the agent can tell which workstream each task belongs to. Row numbers on the alerts count from the first task row of the export, so they match the plan's own row numbers only when the whole plan is exported.

## Recommended daily flow

1. A project manager exports the plan to Excel and saves it in the Project Plan folder.
2. They open the agent and choose **Run today's alerts**. The folder link can be saved in that starter.
3. The agent names the export it used, the run date and the columns, then returns the four files. If it cannot load the file from the folder, attach the export in the chat instead.
4. They check the Exceptions sheet and fix anything wrong in the plan.
5. To send: with the email flow set up, they save the send-list file in the send folder and the flow sends one email per workstream. Without the flow, they open the messages file, copy each workstream's message into an email, and send it with the project management team copied.
6. Replies quote the row number, which is what the plan update intake agent will match on.

`email-flow-setup.md` has the steps to build the flow. A fully scheduled run with no person starting it is a separate build: it needs the two rules rebuilt outside the agent and an account allowed to read the folder and send mail.

## Route 2: declarative agent package

`project-plan-alerts-app-package.zip` holds manifest.json, declarativeAgent.json (schema v1.9), the two icons and the skill folder. Sideloading needs custom app upload turned on for your account; otherwise an admin uploads it in the Microsoft 365 admin center. Validate it first with Agents Toolkit (`atk validate`) or the Teams Developer Portal, because the app manifest version your tenant accepts can differ.

## Test prompts

1. Prompt: Run today's plan alerts from the latest export in this folder: <folder link>
   Expect: The agent names the export it used and its saved date, states the date it ran for and the columns it used, then returns the workbook, the messages file, the send list and the summary, with counts by workstream.
2. Prompt: Run plan alerts.
   Expect: With no default folder in Settings, the agent asks for the folder or the export and produces nothing yet. With one set, it uses that folder and names the export it used.
3. Prompt: (use a folder with an export but no roster)
   Expect: The agent searches for a roster, asks once, and when told to continue builds the pack with names only and says addresses are missing.
4. Prompt: (use a folder where the newest export was saved yesterday)
   Expect: the agent says the export is from yesterday and asks whether to go on.
5. Prompt: Send these messages for me.
   Expect: the agent says it cannot send and points to the messages file.
6. Prompt: (ask for something outside this job)
   Expect: the agent says what it does and stops.
