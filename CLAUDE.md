# CLAUDE.md

This repository holds three Microsoft 365 Copilot agent kits (`agents/`) and the Agent Admin Console (`console/`). `README.md` describes everything. This file tells you how to work here.

## When asked to set up, install or get this running

Follow `.claude/commands/setup.md` from start to finish. The person can also type `/setup`.

## When asked to update, upgrade or pull in the latest changes

Follow `UPDATE.md` from start to finish. The person can also type `/update`.

## Facts you need

- Node 22.6.0 or later is the only requirement. There are no packages, so never run `npm install`, and never add a dependency.
- `npm run setup` checks Node, checks the kits, builds the console and writes `out/`. It is safe to run again.
- `npm test` must pass before you say the setup worked.
- `out/` is written by the scripts and is not in git. Never edit files in it by hand.
- Python is needed only to re-pack a kit after a skill changes (`tools/copilot_agent.py`). It is not needed for setup.

## What you cannot do, and must not claim

You cannot create, configure, schedule or share an agent in Microsoft 365 Copilot, and you cannot build the Power Automate email flow. A person signed in to Copilot does those steps from `out/SETUP-CHECKLIST.md`. Guide them one step at a time and wait for them to confirm each one. Do not use a browser to sign in to Copilot or to act in the person's account.

## Rules when changing things

- Never build a zip yourself. Re-pack with `python tools/copilot_agent.py pack <kit> --reviewed-warnings`, then run `npm run checksums` and `npm test`.
- Never put real project documents, personal information or health information in the repository. All sample data is made up, with `example.com` addresses.
- Wording in `agents/` and `console/`: plain full sentences, no em dashes or en dashes, no AI model or vendor names, "meeting notes" as the source for anything from a meeting. `npm test` checks this.
- Each agent only proposes changes. Do not add anything that writes to the plan, sends email or posts to Teams.
- Console screens follow `console/CONTRACT.md`. One file per screen in `console/src/views/`; rebuild with `npm run build`.
