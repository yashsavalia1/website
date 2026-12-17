/* A tiny static server, plus a silent browser, shared by the tests. */
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
const pw = createRequire(path.join(path.dirname(fileURLToPath(import.meta.url)), '../tools/package.json'))('playwright');
const TYPES = {'.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png'};

export async function serve(dir) {
  const srv = http.createServer((q, r) => {
    const f = path.join(dir, path.normalize(decodeURIComponent(q.url.split('?')[0])).replace(/\/$/, '/index.html'));
    if (!f.startsWith(path.resolve(dir)) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); }
    r.writeHead(200, {'content-type': TYPES[path.extname(f)] || 'application/octet-stream'}); fs.createReadStream(f).pipe(r);
  });
  await new Promise(ok => srv.listen(0, '127.0.0.1', ok));
  return {url: `http://127.0.0.1:${srv.address().port}/`, close: () => srv.close()};
}
export async function open({engine = 'chromium', mobile = false, problems = [], ...options} = {}) {
  const browser = await pw[engine].launch();
  const {isMobile, ...phone} = pw.devices['iPhone 13'];
  const ctx = await browser.newContext({...(mobile ? {...phone, ...(engine === 'firefox' ? {} : {isMobile})} : {viewport: {width: 1280, height: 800}}), reducedMotion: 'reduce', ...options});
  // tests must never play through the speakers: without an audio API the engine stays silent
  await ctx.addInitScript(() => { window.AudioContext = window.webkitAudioContext = undefined; });
  const page = await ctx.newPage();
  page.on('pageerror', e => problems.push('page error: ' + e.message));
  page.on('console', m => { if (m.type() === 'error' && !/fonts\.g|ERR_|net::/.test(m.text())) problems.push('console: ' + m.text()); });
  page.on('response', r => { if (r.status() >= 400 && r.url().startsWith('http://127')) problems.push(`${r.status()} ${r.url()}`); });
  return {browser, ctx, page, problems};
}
