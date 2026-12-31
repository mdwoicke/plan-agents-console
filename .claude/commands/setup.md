---
description: Set up the three Copilot agents and the Agent Admin Console end to end
---

Set up this project from start to finish. Do every step in order. Stop and tell the person only when a step fails or needs them.

## 1. Check Node

Run `node --version`.

- 22.6.0 or later: go to step 2.
- Older or missing: tell the person which version they have and ask whether you may install Node 22.6.0. On their yes, use what is already on the computer, in this order: `nvm install 22.6.0` then `nvm use 22.6.0`; or `fnm install 22.6.0` then `fnm use 22.6.0`; or `volta install node@22.6.0`. If none of those tools is present, give them the installer link https://nodejs.org/dist/v22.6.0/ and wait. Check `node --version` again before going on.

## 2. Run the setup

Run `npm run setup`. Do not run `npm install`; there are no packages.

If it stops, read the message. `README.md` has a table under "If something goes wrong". Fix the cause and run it again. Never edit a zip or `agents/checksums.json` just to get past a check.

## 3. Run the tests

Run `npm test`. All tests must pass. If one fails, show the failing line and fix the cause before going on.

## 4. Open the console

Run `npm start` in the background and give the person the address it prints (http://127.0.0.1:4173/). Tell them it starts with made-up sample data, and that the file `out/console/agent-admin-console.html` can also be opened directly with no server.

## 5. Walk the person through Copilot

Read `out/SETUP-CHECKLIST.md`. Tell the person plainly that you cannot create the agents for them, then take them through it one agent at a time, in order: AGT-04, AGT-05, AGT-06.

For each agent:

1. Give the full path of its folder in `out/agents/`.
2. Read its `agent-setup.md` and give them the name, the description and the capabilities to turn on.
3. Tell them to paste all of `agent-instructions.md` into Instructions, and point out any Settings lines they must fill in, such as the Project Plan folder link.
4. Tell them which zip to upload under Skills.
5. Give them the first test prompt from `agent-setup.md` and the sample files to use, and say what a good result looks like.
6. Wait for them to say it worked before starting the next agent. If Copilot shows an error, ask for the exact text and work from that.

For AGT-04, mention that sending the messages by email needs the Power Automate flow in `email-flow-setup.md`, and ask whether they want to do that now or later.

## 6. Finish

Report in a few lines: the Node version, that the setup and tests passed, where the console is, which agents the person confirmed in Copilot, and anything left to do. Say clearly which parts you ran yourself and which parts the person did.
