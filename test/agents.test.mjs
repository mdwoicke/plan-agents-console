import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { loadAgents, nodeOk, readZip } from '../scripts/lib/common.mjs';
import { verifyAll } from '../scripts/lib/verify-agents.mjs';

test('there are three agents', () => {
  assert.deepEqual(loadAgents().map((a) => a.id), ['AGT-04', 'AGT-05', 'AGT-06']);
});

for (const r of verifyAll()) {
  test(r.agent.id + ' ' + r.agent.name + ': kit is complete and zips match the source', () => {
    assert.deepEqual(r.problems, []);
  });
}

test('each skill zip has SKILL.md at the top and scripts Copilot can run', () => {
  for (const a of loadAgents()) {
    const names = readZip(a.skillZip).map((e) => e.name);
    assert.ok(names.includes('SKILL.md'), a.skill + ': SKILL.md at the top of the zip');
    assert.ok(names.some((n) => /^scripts\/.+\.py$/.test(n)), a.skill + ': has a script');
    assert.ok(names.every((n) => !n.includes('__pycache__')), a.skill + ': no cache files');
  }
});

test('each app package names its skill', () => {
  for (const a of loadAgents()) {
    const entries = readZip(a.appZip);
    const manifest = JSON.parse(entries.find((e) => e.name === 'manifest.json').data.toString('utf8'));
    assert.ok(manifest.name && manifest.id, a.skill + ': manifest has a name and an id');
    assert.ok(entries.some((e) => e.name === 'skills/' + a.skill + '/SKILL.md'));
  }
});

test('the Node version check', () => {
  assert.equal(nodeOk('22.6.0'), true);
  assert.equal(nodeOk('24.1.0'), true);
  assert.equal(nodeOk('22.5.1'), false);
  assert.equal(nodeOk('20.16.0'), false);
});

test('the console data describes the same agents as the kits', () => {
  const data = JSON.parse(fs.readFileSync(new URL('../console/data/console.json', import.meta.url), 'utf8'));
  for (const a of loadAgents()) {
    const inConsole = data.agents.find((x) => x.id === a.id);
    assert.ok(inConsole, a.id + ' is in the console data');
    assert.equal(inConsole.name, a.name);
  }
});
