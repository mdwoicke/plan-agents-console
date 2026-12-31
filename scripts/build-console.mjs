// Build the Agent Admin Console: put the data, theme, core and every screen
// into console/src/shell.html and write one self-contained page.
// Run: npm run build
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { CONSOLE_DIR, CONSOLE_OUT, rel } from './lib/common.mjs';

export function buildConsole() {
  const src = path.join(CONSOLE_DIR, 'src');
  const read = (p) => fs.readFileSync(p, 'utf8');
  const views = fs.readdirSync(path.join(src, 'views')).sort();
  const js = views.filter((f) => f.endsWith('.js'));
  const css = views.filter((f) => f.endsWith('.css'));
  const data = JSON.parse(read(path.join(CONSOLE_DIR, 'data', 'console.json')));
  const parts = {
    '/*__THEME__*/': read(path.join(src, 'theme.css')),
    '/*__VIEWCSS__*/': css.map((f) => read(path.join(src, 'views', f))).join('\n'),
    '/*__DATA__*/null': JSON.stringify(data).replaceAll('</', '<\\/'),
    '/*__CORE__*/': read(path.join(src, 'core.js')),
    '/*__VIEWS__*/': js.map((f) => '/* ' + f + ' */\n' + read(path.join(src, 'views', f))).join('\n'),
  };
  let page = read(path.join(src, 'shell.html'));
  for (const [marker, text] of Object.entries(parts)) {
    if (page.split(marker).length !== 2) throw new Error('shell.html must contain ' + marker + ' exactly once');
    if (marker !== '/*__DATA__*/null' && text.toLowerCase().includes('</script')) throw new Error(marker + ' contains a closing script tag');
    // split and join, because String.replace would expand "$&" and "$'" found in the inserted code
    page = page.split(marker).join(text);
  }
  fs.mkdirSync(path.dirname(CONSOLE_OUT), { recursive: true });
  fs.writeFileSync(CONSOLE_OUT, page);
  return { file: CONSOLE_OUT, screens: js.length, planRows: data.plan.rows.length, agents: data.agents.length, kb: Math.round(Buffer.byteLength(page) / 1024) };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const r = buildConsole();
  console.log('Wrote ' + rel(r.file) + ': ' + r.screens + ' screens, ' + r.agents + ' agents, ' + r.planRows + ' plan rows, ' + r.kb + ' KB');
}
