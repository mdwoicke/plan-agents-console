// Checks that each agent kit is complete and that its upload zips match the source files beside them.
import fs from 'node:fs';
import path from 'node:path';
import { AGENTS_DIR, loadAgents, readZip, rel, sameContent, sha256, walk } from './common.mjs';

const INSTRUCTION_LIMIT = 8000; // Copilot agent instructions box

function compare(problems, label, zipEntries, dir, prefix = '') {
  const inZip = new Map(zipEntries.filter((e) => e.name.startsWith(prefix)).map((e) => [e.name.slice(prefix.length), e.data]));
  const onDisk = walk(dir);
  for (const name of onDisk) {
    if (!inZip.has(name)) problems.push(label + ' is missing ' + prefix + name);
    else if (!sameContent(inZip.get(name), fs.readFileSync(path.join(dir, name)))) problems.push(label + ' holds an older copy of ' + prefix + name);
  }
  for (const name of inZip.keys()) if (!onDisk.includes(name)) problems.push(label + ' holds ' + prefix + name + ', which is not in ' + rel(dir));
}

export function verifyAgent(agent, checksums) {
  const problems = [];
  const need = [
    [agent.skillDir, 'the skill folder'], [path.join(agent.skillDir, 'SKILL.md'), 'SKILL.md'],
    [agent.skillZip, 'the skill zip'], [agent.appZip, 'the app package zip'],
    [agent.instructions, 'agent-instructions.md'], [agent.setupSheet, 'agent-setup.md'],
  ];
  for (const [p, what] of need) if (!fs.existsSync(p)) problems.push('missing ' + what + ' (' + rel(p) + ')');
  if (problems.length) return { agent, ok: false, problems };

  const skillMd = fs.readFileSync(path.join(agent.skillDir, 'SKILL.md'), 'utf8');
  const name = /^name:\s*["']?([^"'\r\n]+)/m.exec(skillMd);
  if (!name || name[1].trim() !== agent.skill) problems.push('SKILL.md name is not "' + agent.skill + '"');

  const chars = fs.readFileSync(agent.instructions, 'utf8').length;
  if (chars > INSTRUCTION_LIMIT) problems.push('agent-instructions.md is ' + chars + ' characters, over the ' + INSTRUCTION_LIMIT + ' limit');

  for (const [zip, label] of [[agent.skillZip, 'skill zip'], [agent.appZip, 'app package zip']]) {
    let entries;
    try { entries = readZip(zip); } catch (e) { problems.push(label + ' cannot be read: ' + e.message); continue; }
    if (entries.some((e) => e.name.includes('\\'))) problems.push(label + ' has a path with a backslash, which Copilot rejects');
    if (label === 'skill zip') {
      compare(problems, label, entries, agent.skillDir);
    } else {
      const appDir = path.join(agent.dir, 'kit', 'app-package');
      compare(problems, label, entries.filter((e) => !e.name.startsWith('skills/')), appDir);
      compare(problems, label, entries, agent.skillDir, 'skills/' + agent.skill + '/');
    }
    const key = rel(zip).replace(/^agents\//, '');
    if (!checksums[key]) problems.push(label + ' has no entry in agents/checksums.json. Run: npm run checksums');
    else if (checksums[key] !== sha256(zip)) problems.push(label + ' does not match agents/checksums.json. If you re-packed it on purpose, run: npm run checksums');
  }
  return { agent, ok: problems.length === 0, problems, instructionChars: chars };
}

export function verifyAll() {
  const file = path.join(AGENTS_DIR, 'checksums.json');
  const checksums = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {};
  return loadAgents().map((a) => verifyAgent(a, checksums));
}
