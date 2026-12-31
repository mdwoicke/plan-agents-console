// Check the kits without building anything. Run: npm run verify
import { nodeOk } from './lib/common.mjs';
import { verifyAll } from './lib/verify-agents.mjs';

if (!nodeOk()) { console.error('Node 22.6.0 or later is needed. This is ' + process.versions.node + '.'); process.exit(1); }
let bad = 0;
for (const r of verifyAll()) {
  console.log((r.ok ? 'OK    ' : 'FAIL  ') + r.agent.id + ' ' + r.agent.name);
  for (const p of r.problems) { console.log('        ' + p); bad++; }
}
if (bad) { console.error('\n' + bad + ' problem(s) found.'); process.exit(1); }
console.log('\nAll kits are complete and their zips match the source.');
