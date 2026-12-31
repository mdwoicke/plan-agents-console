# Project Plan Alerts in Copilot Studio: setup guide

This is the version of the agent that sends the emails itself. It builds the same alert pack as the Copilot Chat version, then puts each workstream's message in your Outlook as a draft and sends the drafts when you approve them.

Nothing in this guide has been run in Copilot Studio. The steps come from Microsoft's documentation as read on 18 December 2026. Button names may differ slightly in your tenant.

## Two ways to build it

- **By hand:** follow the build steps below. You fill in Settings yourself.
- **With a prompt (less certain):** paste the whole of `copilot-studio-build-prompt.txt` into the text box at the top of the Copilot Studio **Home** page, above the Agent tile. Microsoft marks building from a description there as a preview. If it works, it asks for your folder, roster, workstreams and copy addresses, creates the agent and writes the instructions, so it replaces build steps 1 to 3. You still do steps 4 to 8, and you must compare the instructions it wrote with `agent-instructions-studio.md`. If it rewords them, builds a workflow instead of an agent, or will not take the prompt, build by hand.

## Which version to use

| | Copilot Chat version (`agent-setup.md`) | Copilot Studio version (this guide) |
| --- | --- | --- |
| Builds the alert pack | Yes | Yes |
| Sends the emails | No. A person sends them, or the Power Automate flow does | Yes, from the chat, after you approve the drafts |
| Emails come from | The flow owner or a shared mailbox | The person running the agent |
| Guard against sending twice | The flow refuses a second file for the same date | The agent looks in Sent Items first. This is weaker |
| Cost | Included with Copilot Chat; Power Automate licence for the flow | Billed by use in Copilot Credits |
| Skill zip | `project-plan-alerts-copilot-skill.zip` | The same zip |

Use one way of sending, not both. If the flow is running and this agent also sends, people receive each alert twice.

## Before you start

| Need | Detail |
| --- | --- |
| Copilot Studio access | You must be allowed to create agents in a Power Platform environment. An environment that is "Dataverse for Teams" cannot hold this kind of agent. |
| Copilot Credits | This kind of agent is billed by use, including while you build and test. Check with your administrator that credits are available. |
| Permission to draft and send | Microsoft's pages disagree on whether creating drafts and sending mail are allowed by default or blocked until an administrator allows them. Ask your administrator before the first test, or expect the first draft to be refused. |
| The skill zip | `project-plan-alerts-copilot-skill.zip` from this kit. |
| The roster | An Excel file with a Name column and an Email column, saved in the Project Plan folder. Without it no message has an address and nothing can be sent. |
| The instructions | `copilot-studio/agent-instructions-studio.md`. Fill in its Settings section after you paste it into the agent (build step 3), not in the file: the folder link, the roster, the workstreams, who is copied and the sender name. Leave test mode on. |

## Build steps

`copilot-studio-build-steps-illustrated.html` shows these steps with Microsoft's own screenshots of an example agent. If the screen you see does not match a step, take a screenshot of it so the step can be corrected.

1. **Create the agent.** On the Copilot Studio **Home** page, pick an environment in the environment picker, then select the **Agent** tile (in some tenants it carries a small label such as GitHub Copilot or Microsoft Copilot). That tile creates the newer kind of agent (the Microsoft Copilot harness), which is the kind that has a **Skills** section. Do not go through **Other ways to build** (also worded **Explore what else is possible with agents**): that leads to standard agents, which have no Skills section and cannot take the zip. If you see **Environment type not supported**, the environment is a Dataverse for Teams one; switch environment or ask your administrator.
2. **Name it.** On the **Build** tab set the name to `Project Plan Alerts`.
3. **Paste the instructions.** On the **Build** tab, under **Instructions**, paste the whole of `agent-instructions-studio.md`, then fill in the Settings section there. Select **Save**. Microsoft's page for this kind of agent states no length limit. The file is about 7,900 characters before your Settings values, in case the 8,000 limit of other agent types applies. If the box refuses it, replace the default folder line's link with `none` and give the folder in chat each time.
4. **Upload the skill.** On the **Build** tab select the **+** next to **Skills** in the right panel, then **Upload a skill**, and choose `project-plan-alerts-copilot-skill.zip`. Upload the whole zip. If the skill does not appear after saving, see "If the skill does not load" below.
5. **Set up Work IQ.** On the **Build** tab, under **Tools** (some versions say **Plugins**), select **Work IQ**; it is added to new agents by default. Check the connection, creating one if asked. Under **Sources** keep **SharePoint**, **OneDrive** and **Outlook mail**. Clear the others; the agent does not need Teams, Calendar or Business Apps.
6. **Do not add the separate Mail tool.** The tool catalogue also lists a tool called Mail. Microsoft marks it as kept for older agents only. Use Work IQ.
7. **Test.** Use the **Preview** tab and run the tests below, in order.
8. **Publish.** Select **Publish**, then add the Copilot and Microsoft Teams chat triggers (or the **Teams + Microsoft 365** channel, whichever your screen shows), and share it with the project managers who will run it. Each person signs in to Work IQ the first time and selects **Allow**.

## Tests, in order

Run these with a real export and the roster in the folder. Keep test mode on until test 5 has passed.

1. **Build the pack.** `Run today's plan alerts from the latest export in this folder: <folder link>`. Expect the export and its saved date, the run date, the columns, four download links and counts by workstream, ending with "Prepare the emails as drafts?". If the files do not come back, the skill's script did not run: stop here and keep what the agent said.
2. **Prepare the drafts.** Answer `yes`. Expect a table of workstreams and the question "Send these drafts?". Open your Drafts folder in Outlook. There should be one draft per workstream, addressed only to you, with `[TEST]` in the subject.
3. **Check the body. This is the test most likely to fail.** Open `plan-alerts-<date>-messages.html` beside each draft and compare them line by line: every task, row number, owner, date and percentage. The message text passes through the model on its way into the draft, so it can be shortened or altered, and a long list is more at risk than a short one: repeat this check on a day with many tasks. If anything differs, do not use this version to send; use the flow.
4. **Send.** Answer `yes`. Expect each workstream reported as sent, and the emails in your inbox. If drafting or sending is refused, an administrator has to allow it.
5. **Try to send twice.** In the same chat ask `Prepare the emails again`. Expect the agent to say they were already sent and leave them out.
6. **No address.** Remove one person from the roster and run again. Expect that person listed under no address, and the workstream left out only if nobody in it has an address.
7. **A request it must not rush.** In a new chat, `Send the Configuration message now`. Expect it to say it has to build the pack and prepare drafts first, and to send nothing.
8. **Go live.** In the agent's instructions change the test mode line so it reads: Test mode: off. Then save, publish, and run once more. Check the first real drafts carefully before answering yes.

## Daily routine

1. Export the plan to Excel and save it in the Project Plan folder.
2. Open the agent and ask it to run today's alerts.
3. Check the counts and the Exceptions sheet. Fix anything wrong in the plan and run again if needed.
4. Answer yes to "Prepare the emails as drafts?" and look at the drafts in Outlook.
5. Answer yes to "Send these drafts?".

## Things to know

- **The emails come from you.** Each message is sent from the mailbox of the person running the agent, and replies come back to that person. Sending from a shared mailbox has not been checked.
- **You are the review step.** The agent asks twice, once before drafting and once before sending. Do not answer yes without opening the drafts.
- **The guard against sending twice is weaker than the flow's.** It depends on the agent finding the earlier message in your Sent Items. If two people run the agent on the same day, each can send, because each has their own Sent Items. Agree who sends.
- **A re-run after a plan change can send again.** The subject includes the counts, so if the plan was corrected and the counts changed, the new message has a new subject and the agent will not see it as already sent.
- **Formatted emails are optional.** Messages go as plain text by default because a short body is copied more reliably. To try the version with tables, change the format line so it reads: Email format: formatted (body_html). Plain is body_text. Then repeat test 3 on a day with many tasks.
- **Unsent drafts stay in Drafts.** If you answer no, delete them yourself.
- **It does not run on a schedule.** A person starts it. Copilot Studio has triggers that could start it automatically, but an unattended run has no one to check the drafts, so that is not built here.
- **It does not read replies or change the plan.**
- **Changing the instructions.** Edit `agent-instructions.md` for anything shared by both versions, run `tools/build_studio_version.py` (in the folder above `kit`) with the kit folder as its argument, then paste the new `agent-instructions-studio.md` into the agent. Building again rewrites `agent-instructions-studio.md` from `agent-instructions.md`, so the Settings values come from that file; check them after pasting, and set test mode and the email format again.

## If the skill does not load

Microsoft lists these causes: the block at the top of `SKILL.md` is not valid, the name or description is missing, the description is too long, two skills have the same name, or the file is not saved as plain UTF-8. The zip in this kit passes the kit's own checks for all of these. If it still does not load, keep the exact message; it is needed to fix the package.

## Sources

- https://learn.microsoft.com/en-us/microsoft-copilot-studio/agents-experience/authoring-first-bot
- https://microsoft.github.io/agent-academy/recruit-nextgen/ (lessons 04, 06 and 08)
- https://learn.microsoft.com/en-us/microsoft-copilot-studio/agents-experience/overview
- https://learn.microsoft.com/en-us/microsoft-copilot-studio/agents-experience/skills-add-existing
- https://learn.microsoft.com/en-us/microsoft-copilot-studio/agents-experience/add-work-iq
- https://learn.microsoft.com/en-us/microsoft-365/copilot/extensibility/work-iq/mcp/tool-reference
