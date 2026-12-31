# Plan Agents and Console

Three Microsoft 365 Copilot agents that keep a project plan up to date, and the console that administers them.

| | Agent | What it does |
|---|---|---|
| AGT-04 | Project Plan Alerts | Reads the plan export each day and prepares one alert message for each workstream, listing overdue and in progress tasks. |
| AGT-05 | Plan Update Intake | Reads the replies to the alerts and prepares the end of day list of proposed plan updates. |
| AGT-06 | Meeting Notes to Plan and IRAD | Reads meeting notes and proposes changes to the project plan and the IRAD log. |

The **Agent Admin Console** is one web page. It holds each agent's set-up and rules, prepares the alert messages, holds the review queue of proposed changes, and tracks what is still to be decided.

Every agent only proposes. A project manager reviews each list and enters the changes in the plan by hand.

## Set up with Claude Code

1. Clone this repository and open the folder in Claude Code.
2. Type `/setup`, or say "set up this project".

Claude Code then does the whole install: it checks Node, installs Node 22.6 if it is missing (it asks first), runs the setup, runs the tests, opens the console, and walks you through creating the three agents in Copilot one step at a time. Its instructions are in `CLAUDE.md` and `.claude/commands/setup.md`.

## Set up by hand

You need **Node 22.6.0 or later**. Nothing else is installed: the scripts use only what comes with Node, so there is no `npm install` step.

```
npm run setup
```

This takes a few seconds and does four things:

1. Checks the Node version.
2. Checks the three agent kits: every file is present, and each upload zip matches the source files beside it.
3. Builds the console into `out/console/agent-admin-console.html`.
4. Gathers each agent's upload files into `out/agents/` and writes `out/SETUP-CHECKLIST.md`.

Then open `out/SETUP-CHECKLIST.md` and follow it.

### Getting Node 22.6

| System | Command |
|---|---|
| Windows with nvm-windows | `nvm install 22.6.0` then `nvm use 22.6.0` |
| macOS or Linux with nvm | `nvm install` (reads `.nvmrc`) then `nvm use` |
| Any system | Download the installer from https://nodejs.org/dist/v22.6.0/ |

Check with `node --version`. Any version from 22.6.0 upwards works.

## What the setup can and cannot do

| It does | It cannot |
|---|---|
| Check the kits and build the console | Create an agent in Copilot |
| Gather the zips and instructions for upload | Build the email flow in Power Automate |
| Write the checklist of remaining steps | Schedule an agent, send email, post to Teams or change the plan |

Creating the agents needs a person signed in to Microsoft 365 Copilot. It takes about ten minutes for each agent and the checklist lists every step.

## Commands

| Command | What it does |
|---|---|
| `npm run setup` | The full setup described above. Safe to run again. |
| `npm start` | Serves the console at http://127.0.0.1:4173/ on this computer only. Use `npm start -- 4174` for another port. |
| `npm run build` | Rebuilds the console only. |
| `npm run verify` | Checks the kits only. |
| `npm test` | Runs the tests: build, kits, and the wording rules. |
| `npm run checksums` | Records new zip checksums. Run it only after re-packing a kit on purpose. |

## What is in the repository

```
agents/
  agents.json                  the list of agents the scripts work from
  checksums.json               SHA-256 of every upload zip
  project-plan-alerts/         AGT-04
  plan-update-intake/          AGT-05
  meeting-notes-to-plan/       AGT-06
console/
  data/console.json            the console's starting data (made-up samples)
  src/                         shell.html, theme.css, core.js and one file per screen in views/
  CONTRACT.md                  the rules every screen follows
scripts/                       setup, build, verify, serve (Node, no packages)
test/                          tests, run with npm test
tools/copilot_agent.py         checks and re-packs a kit (Python, only needed when you change a skill)
out/                           written by the setup, not kept in git
```

Each agent folder has the same shape:

| Path | What it is |
|---|---|
| `agent-spec.json` | The definition the kit was generated from. |
| `kit/agent-instructions.md` | The instructions to paste into the agent. |
| `<agent>-user-guide.pdf` and `.md` | The user guide for the people who run the agent: what to give it, the steps, how to read the output, what to do when something goes wrong. |
| `kit/agent-setup.md` | Name, description, starters, capabilities, upload steps and test prompts. |
| `kit/<name>-copilot-skill.zip` | The skill to upload to the agent. |
| `kit/<name>-app-package.zip` | The same agent as an app package, for Agents Toolkit or an admin upload. |
| `kit/skill/<name>/` | The skill's source: `SKILL.md`, `references/`, `assets/` and the Python scripts Copilot runs. |
| `sample/` | Made-up input files and the output they produce, for testing. |

Project Plan Alerts also has `kit/email-flow-setup.md` (the Power Automate flow that sends the messages), build prompts that have Copilot do the building, and a Copilot Studio route with an illustrated guide in `kit/copilot-studio/`.

## Updating a copy you already set up

Open the folder in Claude Code and type `/update`, or ask it to update the project. It follows `UPDATE.md`: it has you save a backup of your console data, pulls the changes, rebuilds, runs the tests and checks the new screens are there.

## Using the console

Open `out/console/agent-admin-console.html` in a browser, or run `npm start`. It needs no network.

- It starts with made-up sample data. Enter your own project management team and roster on the Workstreams screen, and load your own plan rows on the Plan export screen.
- Every change saves in the browser you are using, on that computer only. Use "Download a backup" in Data and settings to keep or share your data.
- The User guides screen holds the full guide for six agents: the three in this project, and three more whose guides are in `guides/` (their kits are not part of this project). The Agents screen lists every guide and kit file. The file links open when the console is opened from this folder or with `npm start`.
- A setting changed in the console is a record of the intended set-up. A person then copies it into the agent in Copilot.

To change the starting data, edit `console/data/console.json`, run `npm run build`, then choose "Reset to the sample data" in Data and settings.

To change a guide, edit its entry under `guides` in `console/data/console.json` and the Markdown guide in the agent's folder, then run `npm run build`. The PDF is a printed copy of the same text and is not rebuilt by this project.

To change a screen, edit its file in `console/src/views/` and run `npm run build`. `console/CONTRACT.md` describes the shared functions and the look.

## Changing an agent

1. Edit the files in `agents/<agent>/kit/skill/<name>/`, or the instructions in `kit/agent-instructions.md`.
2. Re-pack the kit. This is the only step that needs Python (3.9 or later):
   ```
   python tools/copilot_agent.py check agents/<agent>/kit
   python tools/copilot_agent.py pack agents/<agent>/kit --reviewed-warnings
   ```
   Always let this tool build the zips. Zips made by hand have failed to import into Copilot.
3. Run `npm run checksums`, then `npm test`.
4. Upload the new skill zip to the agent in Copilot.

If you change the instructions, also paste them into the agent in Copilot. The copy inside `kit/app-package/declarativeAgent.json` is only used by the app package route.

## If something goes wrong

| What you see | What to do |
|---|---|
| "Node 22.6.0 or later is needed" | Install Node 22.6 as shown above and run the setup again. |
| "holds an older copy of ..." | A skill file was edited after the zip was made. Re-pack the kit as described in "Changing an agent". |
| "does not match agents/checksums.json" | The zip changed. If that was on purpose run `npm run checksums`. If not, restore the file with `git checkout`. |
| "Port 4173 is in use" | Run `npm start -- 4174`. |
| Copilot refuses a zip | Note the exact message, check the kit with `python tools/copilot_agent.py check`, and re-pack. |
| The console shows old data after a rebuild | It is showing your saved copy. Download a backup, then choose "Reset to the sample data" in Data and settings. |

## What has and has not been tested

Tested by `npm test` and `npm run setup`: the console builds, the kits are complete, the zips match their source, and the wording rules hold.

Not tested here: the upload into Copilot, how each agent behaves in Copilot, and the email flow. Test each agent with the files in its `sample/` folder before using real documents.

All sample data in this repository is made up. Do not add real project documents, personal information or health information to it. Skill files can be read by everyone who can use the agent.
