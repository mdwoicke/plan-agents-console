# Project Plan Alerts: build prompts for Copilot

Two prompts, each in its own plain text file. Open the file, select all, copy, and paste it as one message.

| Part | File | Paste it into | What it does |
| --- | --- | --- | --- |
| 1 | `copilot-build-prompt-1-agent.txt` | Copilot Chat > **Agents & Skills** > **New agent** > the **Describe** box | Asks for your folder, roster, workstreams and copy addresses, then sets the agent's name, description, instructions and starter prompts |
| 2 | `copilot-build-prompt-2-flow.txt` | An ordinary Copilot chat (not the agent) | Asks for your site, folders and test address, then walks you through building the email flow in Power Automate one step at a time |

## Have these ready

- The link to the Project Plan folder, with one Excel export of the whole plan saved in it.
- The roster: an Excel file with a Name column and an Email column, saved in that folder.
- The email addresses to copy on every message.
- The workstream names and the plan sections in each, spelled as the plan spells them.
- `project-plan-alerts-copilot-skill.zip` from this kit.
- For part 2: the SharePoint site address, the library name, and `sample/plan-alerts-2026-12-16-send-list.json` from this kit for the test.

## Who receives the emails

Recipients are not typed into either prompt. Each workstream's message goes to the people named on its tasks in the plan, and their addresses come from the roster. Only the copy addresses and the flow's test address are typed in. If there is no roster, create one before the first run; without it the flow sends nothing.

## What stays manual

Copilot does not do these for you. Part 1 ends with a checklist for the first three and part 2 walks you through the last two.

1. Uploading the skill zip on the Configure tab (**Skills** > **Add**). The prompt tells Copilot not to write a skill of its own.
2. Checking that Copilot kept the instructions word for word and under 8,000 characters. Microsoft's documentation says the Describe box writes instructions itself, so it may reword them.
3. Running the test prompts and sharing the agent.
4. Creating the Send and Sent folders.
5. Every click in Power Automate.

## If part 1 does not work as a single message

Neither prompt has been run in Copilot. If the Describe box will not take part 1 (it is about 12,758 characters), if it starts building before asking the questions, or if it rewords the instructions, choose **Skip to configure** and use `agent-setup.md` with `agent-instructions.md` instead. The fields are the same, and you type your values into the Settings section yourself.

## If you want the agent to send the emails itself

That needs Copilot Studio instead of the flow. See `copilot-studio/copilot-studio-setup.md`. Use one way of sending, not both.

## Keeping the copies the same

Part 1 carries the text of `agent-instructions.md` with the Settings values replaced by markers, and part 2 carries `email-flow-setup.md` in full. If either file changes, build the two prompt files again.
