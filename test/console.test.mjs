import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildConsole } from '../scripts/build-console.mjs';

test('the console builds into one self-contained page', () => {
  const r = buildConsole();
  const page = fs.readFileSync(r.file, 'utf8');
  for (const marker of ['/*__THEME__*/', '/*__VIEWCSS__*/', '/*__DATA__*/', '/*__CORE__*/', '/*__VIEWS__*/']) {
    assert.ok(!page.includes(marker), 'marker left in the page: ' + marker);
  }
  assert.equal((page.match(/<script/gi) || []).length, (page.match(/<\/script>/gi) || []).length, 'script tags are balanced');
  assert.equal(r.screens, 13);
  assert.equal(r.agents, 3);
});

test('the data put into the page is the data file', () => {
  const r = buildConsole();
  const page = fs.readFileSync(r.file, 'utf8');
  const start = page.indexOf('window.__DATA__ = ') + 'window.__DATA__ = '.length;
  const end = page.indexOf(';\n', start);
  const inPage = JSON.parse(page.slice(start, end).replaceAll('<\\/', '</'));
  const onDisk = JSON.parse(fs.readFileSync(new URL('../console/data/console.json', import.meta.url), 'utf8'));
  assert.deepEqual(inPage, onDisk);
  assert.deepEqual(inPage.agents.map((a) => a.id), ['AGT-04', 'AGT-05', 'AGT-06']);
});

test('every screen file registers a screen', () => {
  const dir = new URL('../console/src/views/', import.meta.url);
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.js'))) {
    assert.match(fs.readFileSync(new URL(f, dir), 'utf8'), /Con\.view\(\s*'[a-z]+'/, f + ' calls Con.view');
  }
});

test('every agent has a user guide, and every file the console links to exists', () => {
  const data = JSON.parse(fs.readFileSync(new URL('../console/data/console.json', import.meta.url), 'utf8'));
  const guides = data.guides.items;
  assert.deepEqual(guides.map((g) => g.id), ['AGT-01', 'AGT-02', 'AGT-03', 'AGT-04', 'AGT-05', 'AGT-06']);
  for (const a of data.agents) assert.ok(guides.some((g) => g.id === a.id), a.id + ' has a user guide');
  for (const g of guides) {
    assert.ok(g.guide.steps.length && g.guide.outputs.length, g.id + ' guide has steps and outputs');
    assert.ok(g.files.some((f) => f.file.endsWith('-user-guide.pdf')) && g.files.some((f) => f.file.endsWith('-user-guide.md')), g.id + ' lists its guide files');
    const base = (g.fileBase || data.guides.fileBase).replace('../../', '../');
    for (const f of g.files) assert.ok(fs.existsSync(new URL(base + g.folder + '/' + f.file, import.meta.url)), g.folder + '/' + f.file + ' exists');
  }
});
