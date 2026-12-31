// Shared helpers. Node built-in modules only, so nothing has to be installed.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const OUT = path.join(ROOT, 'out');
export const AGENTS_DIR = path.join(ROOT, 'agents');
export const CONSOLE_DIR = path.join(ROOT, 'console');
export const CONSOLE_OUT = path.join(OUT, 'console', 'agent-admin-console.html');
export const MIN_NODE = [22, 6, 0];

export function nodeOk(version = process.versions.node) {
  const have = version.split('.').map(Number);
  for (let i = 0; i < 3; i++) {
    if (have[i] > MIN_NODE[i]) return true;
    if (have[i] < MIN_NODE[i]) return false;
  }
  return true;
}

export function rel(p) {
  return path.relative(ROOT, p).split(path.sep).join('/');
}

export function sha256(file) {
  return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
}

export function loadAgents() {
  return JSON.parse(fs.readFileSync(path.join(AGENTS_DIR, 'agents.json'), 'utf8')).map((a) => {
    const dir = path.join(AGENTS_DIR, a.folder);
    return {
      ...a,
      dir,
      skillDir: path.join(dir, 'kit', 'skill', a.skill),
      skillZip: path.join(dir, 'kit', a.skill + '-copilot-skill.zip'),
      appZip: path.join(dir, 'kit', a.skill + '-app-package.zip'),
      instructions: path.join(dir, 'kit', 'agent-instructions.md'),
      setupSheet: path.join(dir, 'kit', 'agent-setup.md'),
    };
  });
}

// Every file under a folder, as forward-slash paths relative to it, sorted.
export function walk(dir, base = dir) {
  const found = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === '__pycache__') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) found.push(...walk(full, base));
    else found.push(path.relative(base, full).split(path.sep).join('/'));
  }
  return found.sort();
}

// Read a zip file into [{ name, data }]. Supports stored and deflated entries, which is all these kits use.
export function readZip(file) {
  const buf = fs.readFileSync(file);
  let end = buf.length - 22;
  while (end >= 0 && buf.readUInt32LE(end) !== 0x06054b50) end--;
  if (end < 0) throw new Error('not a zip file: ' + rel(file));
  const count = buf.readUInt16LE(end + 10);
  let p = buf.readUInt32LE(end + 16);
  const entries = [];
  for (let n = 0; n < count; n++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) throw new Error('damaged zip directory: ' + rel(file));
    const method = buf.readUInt16LE(p + 10);
    const packed = buf.readUInt32LE(p + 20);
    const nameLen = buf.readUInt16LE(p + 28);
    const extraLen = buf.readUInt16LE(p + 30);
    const commentLen = buf.readUInt16LE(p + 32);
    const local = buf.readUInt32LE(p + 42);
    const name = buf.toString('utf8', p + 46, p + 46 + nameLen);
    const start = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28);
    const raw = buf.subarray(start, start + packed);
    if (method !== 0 && method !== 8) throw new Error('unsupported compression in ' + rel(file) + ': ' + name);
    if (!name.endsWith('/')) entries.push({ name, data: method === 0 ? Buffer.from(raw) : zlib.inflateRawSync(raw) });
    p += 46 + nameLen + extraLen + commentLen;
  }
  return entries;
}

// Copilot reads text files with either line ending; compare without regard to it.
export function sameContent(a, b) {
  if (a.equals(b)) return true;
  const norm = (x) => x.toString('latin1').replace(/\r\n/g, '\n');
  return norm(a) === norm(b);
}
