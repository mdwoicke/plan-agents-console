// Record the SHA-256 of every upload zip in agents/checksums.json.
// Run this only after re-packing a kit on purpose: npm run checksums
import fs from 'node:fs';
import path from 'node:path';
import { AGENTS_DIR, loadAgents, rel, sha256 } from './lib/common.mjs';

const sums = {};
for (const a of loadAgents()) {
  for (const zip of [a.skillZip, a.appZip]) {
    if (!fs.existsSync(zip)) { console.error('Missing ' + rel(zip)); process.exitCode = 1; continue; }
    sums[rel(zip).replace(/^agents\//, '')] = sha256(zip);
  }
}
fs.writeFileSync(path.join(AGENTS_DIR, 'checksums.json'), JSON.stringify(sums, null, 2) + '\n');
console.log('Wrote agents/checksums.json for ' + Object.keys(sums).length + ' zips');
