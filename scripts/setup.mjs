// One-command setup. Checks Node, checks the three agent kits, builds the console,
// and gathers everything a person needs into out/. Run: npm run setup
import fs from 'node:fs';
import path from 'node:path';
import { CONSOLE_OUT, OUT, ROOT, nodeOk, rel } from './lib/common.mjs';
import { verifyAll } from './lib/verify-agents.mjs';
import { buildConsole } from './build-console.mjs';

const step = (n, text) => console.log('\n[' + n + '/4] ' + text);
const fail = (text) => { console.error('\nSetup stopped: ' + text); process.exit(1); };

step(1, 'Checking Node');
if (!nodeOk()) fail('Node 22.6.0 or later is needed. This is ' + process.versions.node + '. Install it (see README.md), then run this again.');
console.log('      Node ' + process.versions.node + ' is fine.');

step(2, 'Checking the three agent kits');
const results = verifyAll();
for (const r of results) {
  console.log('      ' + (r.ok ? 'OK    ' : 'FAIL  ') + r.agent.id + ' ' + r.agent.name);
  for (const p of r.problems) console.log('            ' + p);
}
if (results.some((r) => !r.ok)) fail('one or more kits did not pass. Nothing was written to out/.');

step(3, 'Building the console');
const built = buildConsole();
console.log('      ' + rel(built.file) + ': ' + built.screens + ' screens, ' + built.kb + ' KB');

step(4, 'Gathering the upload files');
const agentsOut = path.join(OUT, 'agents');
fs.rmSync(agentsOut, { recursive: true, force: true });
const gathered = results.map(({ agent, instructionChars }) => {
  const dest = path.join(agentsOut, agent.id.slice(4) + '-' + agent.folder);
  fs.mkdirSync(dest, { recursive: true });
  const kit = path.join(agent.dir, 'kit');
  // Everything in the kit except the unpacked sources, which are already inside the zips.
  for (const entry of fs.readdirSync(kit, { withFileTypes: true })) {
    if (['skill', 'app-package', 'kit.json'].includes(entry.name)) continue;
    fs.cpSync(path.join(kit, entry.name), path.join(dest, entry.name), { recursive: true });
  }
  const sample = path.join(agent.dir, 'sample');
  if (fs.existsSync(sample)) fs.cpSync(sample, path.join(dest, 'sample'), { recursive: true });
  console.log('      ' + rel(dest));
  return { agent, dest, instructionChars };
});

const L = [];
L.push('# Setup checklist', '', 'Written by `npm run setup`. The files named here are in this `out` folder.', '');
L.push('The script has done the parts a script can do: it checked the kits, built the console and gathered the files.', 'The steps below need a person signed in to Microsoft 365 Copilot. Nothing in this repository can create an agent in Copilot, send email or change the plan.', '');
L.push('## 1. Open the console', '', '- Open `console/agent-admin-console.html` in a browser, or run `npm start` and open the address it prints.', '- It starts with made-up sample data. Go to Workstreams to enter your own project management team and roster.', '');
L.push('## 2. Create the three agents in Copilot', '', 'Do them in this order, because each one uses what the one before it produces.', '');
for (const { agent, dest, instructionChars } of gathered) {
  const d = rel(dest).replace(/^out\//, '');
  L.push('### ' + agent.id + ' ' + agent.name, '', agent.does, '');
  L.push('- [ ] In Copilot Chat choose Agents, then New agent, then Configure.');
  L.push('- [ ] Enter the name, description and conversation starters from `' + d + '/agent-setup.md`.');
  L.push('- [ ] Paste all of `' + d + '/agent-instructions.md` into Instructions (' + instructionChars + ' characters, the limit is 8,000). Fill in the Settings section if it has one.');
  L.push('- [ ] Under Skills choose Add and upload `' + d + '/' + agent.skill + '-copilot-skill.zip`.');
  L.push('- [ ] Turn on the capabilities listed in `agent-setup.md`.');
  L.push('- [ ] Run the test prompts in `agent-setup.md` on the Try it tab, using the files in `' + d + '/sample/`.');
  L.push('- [ ] Share the agent with the people who will use it, and give them its user guide (the User guides screen in the console, or the `-user-guide.pdf` file in `agents/' + agent.folder + '/`).');
  for (const x of agent.extras || []) if (fs.existsSync(path.join(dest, x.file.replace(/^kit\//, '')))) L.push('- Also here: `' + d + '/' + x.file.replace(/^kit\//, '') + '`. ' + x.what);
  L.push('- `' + agent.skill + '-app-package.zip` is only for teams that deploy with Agents Toolkit or an admin upload. Most people do not need it.', '');
}
L.push('## 3. Record it in the console', '', '- [ ] On the Agents screen, set each agent\'s status and settings to match what you set in Copilot.', '- [ ] On the Run log screen, record the first test run of each agent.', '- [ ] In Data and settings, download a backup.', '');
L.push('## What has not been tested', '', '- The upload into Copilot and how each agent behaves there. Test with the sample files first.', '- The email flow for Project Plan Alerts. It needs Power Automate and is set up by hand from `email-flow-setup.md`.', '');
fs.writeFileSync(path.join(OUT, 'SETUP-CHECKLIST.md'), L.join('\n'));

console.log('\nSetup finished.');
console.log('  Console:    ' + path.relative(ROOT, CONSOLE_OUT) + '   (or: npm start)');
console.log('  Agents:     ' + path.relative(ROOT, agentsOut));
console.log('  Next steps: ' + path.join('out', 'SETUP-CHECKLIST.md') + '   (these need a person signed in to Copilot)');
