// Wording rules for everything that ships to people: the agent kits and the console.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { AGENTS_DIR, CONSOLE_DIR, ROOT, rel, walk } from '../scripts/lib/common.mjs';

const TEXT = /\.(md|txt|json|js|css|html|py|eml)$/i;
const RULES = [
  [/[\u2013\u2014]/, 'an em dash or en dash'],
  [/\b(transcripts?|recordings?)\b/i, 'a recording or transcript named as a source'],
  [/\b(OpenAI|Anthropic|ChatGPT|GPT-\d|Gemini|Sonnet|Opus|Haiku)\b/, 'an AI model or vendor name'],
];

function textOf(file) {
  // Pictures inside the illustrated guide are long base64 runs; leave them out of the scan.
  return fs.readFileSync(file, 'utf8').replace(/base64,[A-Za-z0-9+/=\s]+/g, 'base64,');
}

for (const dir of [AGENTS_DIR, CONSOLE_DIR, path.join(ROOT, 'guides')]) {
  test('wording rules hold in ' + rel(dir), () => {
    const found = [];
    for (const name of walk(dir).filter((n) => TEXT.test(n))) {
      const text = textOf(path.join(dir, name));
      for (const [pattern, what] of RULES) {
        const m = pattern.exec(text);
        if (m) found.push(rel(path.join(dir, name)) + ': ' + what + ' ("' + text.slice(Math.max(0, m.index - 30), m.index + 30).replace(/\s+/g, ' ') + '")');
      }
    }
    assert.deepEqual(found, []);
  });
}

test('sample people use example.com addresses only', () => {
  const found = [];
  for (const dir of [AGENTS_DIR, CONSOLE_DIR]) {
    for (const name of walk(dir).filter((n) => TEXT.test(n))) {
      for (const m of textOf(path.join(dir, name)).matchAll(/[A-Za-z0-9._%+-]+@([A-Za-z0-9-]+\.[A-Za-z.]{2,})/g)) {
        if (!/^(example\.(com|org|net)|contoso\.com)$/i.test(m[1])) found.push(rel(path.join(dir, name)) + ': ' + m[0]);
      }
    }
  }
  assert.deepEqual([...new Set(found)], []);
});
