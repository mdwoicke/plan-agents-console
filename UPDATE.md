# UPDATE.md

Instructions for Claude Code. Follow them when a person who already has this project set up asks to update it, bring in the latest changes, or get the new screens. The person can also type `/update`.

Do every step in order. Stop and tell the person only when a step fails or needs them. Never run `npm install`; there are no packages.

## What this update brings

| Change | Where the person sees it |
|---|---|
| Agent pipeline screen | Left rail, under Dashboard. Every agent and request by stage, a "Mark as shipped" button and "Copy weekly update". |
| User guides screen | Left rail, under Agents. The full guide for six agents, with a Copy button on every request to type. |
| Guides and documents card | Agents screen, for each of the three plan agents. Lists the guide, setup sheet, instructions, zips and extras. |
| User guide links | Agent pipeline screen and Dashboard, beside each agent. |
| Guide files | `agents/<agent>/` for the three plan agents and `guides/<agent>/` for the other three, each as PDF and Markdown. |
| File links that open | `npm start` now serves the files in `agents/` and `guides/`, read only. |
| Setup checklist | Each agent's list now ends with giving its user guide to the people who use it. |

Nothing in the three agent kits changed. The zips and `agents/checksums.json` are the same, so no agent has to be uploaded to Copilot again.

## 1. Keep the person's console data

The console keeps a person's changes in their browser. A newer console discards that saved copy when the data version in `console/data/console.json` (`meta.version`) is different from the one they have.

1. Ask the person whether they have entered anything of their own in the console (a roster, plan rows, statuses, decisions).
2. If yes, ask them to open the console, go to Data and settings, choose "Download a backup" and tell you when the file is saved. Wait for them.
3. Note the current data version: run `node -e "console.log(JSON.parse(require('fs').readFileSync('console/data/console.json','utf8')).meta.version)"`.

## 2. Stop the running console

If `npm start` is running from an earlier session that you started, stop it. If the person started it in their own terminal, ask them to press Ctrl+C there. Do not stop any other program.

## 3. Check for local changes

Run `git status --short`.

- Nothing listed: go to step 4.
- Files listed: show the list and ask the person whether to keep those changes. To keep them, run `git stash`, do steps 4 to 6, then run `git stash pop` and settle any conflict with the person. Never discard their changes without a clear yes.
- "not a git repository": the folder was copied, not cloned. Ask the person for a fresh copy of the project, or for permission to clone it beside this folder, and continue in the new folder. Do not copy files over the old folder one by one.

## 4. Bring in the changes

Run `git pull --ff-only`.

If it refuses because the histories differ, stop and show the person the message. Do not force, reset or rebase without their yes.

## 5. Check Node and rebuild

1. Run `node --version`. It must be 22.6.0 or later. If it is older, follow step 1 of `.claude/commands/setup.md`.
2. Run `npm run setup`. It checks the kits, rebuilds the console into `out/console/agent-admin-console.html` and rewrites `out/SETUP-CHECKLIST.md`. It is safe to run again.
3. Run `npm test`. All tests must pass. If one fails, show the failing line and fix the cause before going on.

## 6. Open the console and check the update arrived

Run `npm start` in the background and give the person the address it prints. Then check each line below yourself where you can, and ask the person to confirm what they see.

- [ ] The left rail has "Agent pipeline" and "User guides". User guides shows a count of 6.
- [ ] User guides opens a guide with twelve numbered parts for each of AGT-01 to AGT-06.
- [ ] On the Agents screen, each agent has a "Guides and documents" card, and "Open the user guide" goes to its guide.
- [ ] A file link in that card opens the file in a new tab. Check one PDF: `http://127.0.0.1:4173/agents/project-plan-alerts/project-plan-alerts-user-guide.pdf` must return the file, not "Not found".
- [ ] The Agent pipeline screen lists six agents, each with a "User guide" link.

If the person still sees the old screens, the browser is showing an old page: ask them to reload it. If they open the file directly instead of using `npm start`, it is `out/console/agent-admin-console.html`, and any copy of that file saved elsewhere is the old one.

## 7. Put the person's data back

Compare the data version now with the one you noted in step 1.

- Same version: their saved changes are still there. Nothing to do.
- Different version: the console is back on the sample data. Ask the person to go to Data and settings, choose "Restore from a backup" and pick the file from step 1. If the console refuses the file, tell them plainly that the backup came from an older layout, and that the roster, plan rows and statuses need entering again from the backup file, which is readable text.

## 8. Tell the person what is left for them

- Give each agent's users its guide: the User guides screen, or the `-user-guide.pdf` file in the agent's folder.
- The guides were written from each agent's own files and sample output. Nobody has checked the steps against the agents running in Copilot. Ask the person to correct a guide where the agent behaves differently: edit its entry under `guides` in `console/data/console.json` and its Markdown file, then run `npm run build`.
- The guides for AGT-01, AGT-02 and AGT-03 describe agents whose kits are not in this project, so those three have no setup files here.

## What you must not do

- Do not sign in to Copilot or act in the person's account. Creating and sharing agents stays with a person.
- Do not edit a zip or `agents/checksums.json` to get past a check.
- Do not edit files in `out/` by hand. The scripts write them.
- Do not say the update worked until `npm test` passes and the checks in step 6 hold.
