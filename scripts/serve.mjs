// Serve the built console on this computer only. Run: npm start
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { AGENTS_DIR, CONSOLE_OUT } from './lib/common.mjs';
import { buildConsole } from './build-console.mjs';

if (!fs.existsSync(CONSOLE_OUT)) buildConsole();
const TYPES = { '.pdf': 'application/pdf', '.md': 'text/plain; charset=utf-8', '.txt': 'text/plain; charset=utf-8', '.json': 'application/json; charset=utf-8', '.html': 'text/html; charset=utf-8', '.png': 'image/png', '.zip': 'application/zip' };
const port = Number(process.argv[2]) || Number(process.env.PORT) || 4173;
const server = http.createServer((req, res) => {
  const url = (req.url || '/').split('?')[0];
  // The console links to each agent's guides and kit files: serve those, read only, from the agents folder.
  if (req.method === 'GET' && url.startsWith('/agents/')) {
    let file = '';
    try { file = path.resolve(AGENTS_DIR, decodeURIComponent(url.slice('/agents/'.length))); } catch { file = ''; }
    const inside = file.startsWith(AGENTS_DIR + path.sep) && fs.existsSync(file) && fs.statSync(file).isFile();
    if (!inside) { res.writeHead(404, { 'content-type': 'text/plain' }); res.end('Not found'); return; }
    const ext = path.extname(file).toLowerCase();
    res.writeHead(200, { 'content-type': TYPES[ext] || 'application/octet-stream', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' });
    fs.createReadStream(file).pipe(res);
    return;
  }
  if (req.method !== 'GET' || (url !== '/' && url !== '/index.html')) { res.writeHead(404, { 'content-type': 'text/plain' }); res.end('Not found'); return; }
  res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' });
  fs.createReadStream(CONSOLE_OUT).pipe(res);
});
server.on('error', (e) => { console.error(e.code === 'EADDRINUSE' ? 'Port ' + port + ' is in use. Try another one: npm start -- 4174' : e.message); process.exit(1); });
server.listen(port, '127.0.0.1', () => console.log('Agent Admin Console: http://127.0.0.1:' + port + '/  (Ctrl+C to stop)'));
