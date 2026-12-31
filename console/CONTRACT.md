# Agent Admin Console: build contract

One self-contained page, built by `npm run build` into `out/console/agent-admin-console.html`. It must work opened from disk with no network and no libraries.

## What the console is (say it this way in the UI)
A local console for the three project plan agents: AGT-04 Project Plan Alerts, AGT-05 Plan Update Intake, AGT-06 Meeting Notes to Plan and IRAD. It holds each agent's set-up and rules, applies the two alert rules to the plan rows it holds, holds the review queue of proposed plan changes, and tracks capabilities, decisions, dependencies and runs. Changes save in this browser and can be exported. It does not start, schedule or configure the agents in Copilot, send email, post to Teams or change the plan. Never imply it does. "Prepare", "copy", "mark as sent by hand", "accept", "export" are the honest verbs.

## Files and ownership
- `src/shell.html`, `src/core.js`, `src/theme.css`, `src/views/00-dash.css`, `data/*`, `scripts/build-console.mjs`: owned by the lead. Do NOT edit. If you need a core change, say so in your report.
- You own only the files named in your brief, under `src/views/`. One `.js` per screen, plus one optional `.css` with the same base name. All CSS classes you add must start with your screen id (for example `.alerts-msg`) and use theme tokens only (no hex colours, no new fonts).
- Each `.js` file is one IIFE that calls `Con.view('<id>', { title: '...', render: function (root, params) { ... } })`. No globals other than through `Con`. Plain ES5-style browser JS, no modules, no template literals needed but allowed, no external requests, and never the text `</script`.

## Core API (read `src/core.js`, it is short)
- State: `Con.state` (shape: `data/console.json`). After any change call `Con.save()` then `Con.rerender()`.
- Lookups: `Con.agent(id)`, `Con.ws(id)`, `Con.wsName(id)`, `Con.row(n)`, `Con.email(name)`.
- Format: `Con.esc(s)` (use on EVERY piece of data put into HTML), `Con.fmtDate(iso)`, `Con.daysBetween(a,b)`, `Con.pill(group,key)`, `Con.label`, `Con.tone`. Groups: agent, capability, decision, proposal, run.
- Alert rules: `Con.engine.bucket(row, runDate)`, `.byWorkstream(runDate, pilotOnly)`, `.totals(runDate, pilotOnly)`, `.message(w, runDate)`. Run date is `Con.state.meta.runDate`.
- Proposals: `Con.proposals({source, state, ws})`, `Con.OPEN_STATES`, `Con.openCount(source)`, `Con.decide(id, 'approved'|'rejected'|<open state>, note)`, `Con.acceptedCsv()`.
- Runs: `Con.logRun(agentId, 'ok'|'warn'|'fail', summary, by)`.
- Navigation: `Con.go(id, params)`, `Con.params()`. Screen ids: overview, pipeline (every agent and request by stage; data in `state.pipeline`, roles only), plan, alerts, intake, notes, review, agents, guides (the user guide and documents for each agent; content in `Con.seed.guides`, read with `Con.guideFor(id)` and `Con.guideDocsHtml(id)`), teams, readiness, log, settings.
- Furniture: `Con.pageHead({eyebrow,title,lede,actionsHtml})`, `Con.setGate({tone,title,sub,actionsHtml})` (bottom bar, call inside render; cleared on every render), `Con.openSide({title,sub,html})` / `Con.closeSide()` (right panel for detail and source text), `Con.toast(msg,tone)`, `Con.dialog({...})`, `Con.copy(text)`, `Con.download(name,text,mime)`.

## Look
Follow the Forge theme exactly. Read the theme skill file named in your brief (rules, cheat sheet). Key points: one teal `.btn.primary` per screen at most (the gate bar's button counts); amber only where a person must answer or approve; red for failures and blockers; green for done; status is shape plus colour; serif headings, mono for ids, counts, dates and numbers; `.eyebrow` labels; `.stats` strips; `.table-wrap > table.table`; `.callout`; `.tabs`; `.segmented`; `.meter`; `.card`. The dashboard look comes from the Document Forge app: classes in `src/views/00-dash.css` (`.verdict`, `.verdict-sentence`, `.verdict-rule`, `.vphrase`, `.criteria`, `.crit`, `.evidence`, `.exec-nums`, `.segbar`, `.seg-legend`, `.chart` and `.ch-*`, `.plain-rows`/`.prow`, `.rh-headline`, `.rh-item`, `.rh-cards`, `.rh-recent`, `.fail-item`). Reuse those classes instead of inventing new ones.
Every screen: `Con.pageHead` first, then content. Empty lists get a `.state` block. Tables scroll inside `.table-wrap`. Must read well at 1280 and 1440 wide, in dark and light.

## Content rules (strict)
- Plain full sentences. No jargon. No em dashes or en dashes anywhere (use commas, full stops, "to"). No clock times. Dates through `Con.fmtDate`.
- People: never write a real name. The project management team and the plan editors come from the data (`pmTeam`, `planEditors`), as do the sample people.
- Never name an AI model or vendor, and name meeting notes as the only source for anything taken from a meeting.
- Do not invent facts about the agents. Everything about them comes from `Con.state` (agents, capabilities, decisions, dependencies, milestones).
- Sample data must be visibly sample where a reader could take it for real.

## Checking your work
Run `npm run build` from the repository folder, then `npm test`. Do not open a browser; the lead does the visual pass. Report: files written, anything in the core you needed and did not have, anything you were unsure of.
