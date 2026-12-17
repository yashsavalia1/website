/* A tiny static server, plus a silent browser, shared by the tests. */
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
const playwright = () => createRequire(path.join(path.dirname(fileURLToPath(import.meta.url)), '../tools/package.json'))('playwright');
const TYPES = {'.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png'};

export async function serve(dir, port = 0) {
  const srv = http.createServer((q, r) => {
    const f = path.join(dir, path.normalize(decodeURIComponent(q.url.split('?')[0])).replace(/\/$/, '/index.html'));
    if (!f.startsWith(path.resolve(dir)) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); }
    r.writeHead(200, {'content-type': TYPES[path.extname(f)] || 'application/octet-stream'}); fs.createReadStream(f).pipe(r);
  });
  await new Promise(ok => srv.listen(port, '127.0.0.1', ok));
  return {url: `http://127.0.0.1:${srv.address().port}/`, close: () => srv.close()};
}
/* Clicks where a player would. A thing on a wall is aimed at by its click area, because its drawing can hold
 * hidden parts (a view behind a door) that some browsers count in its size. */
export async function clickOn(loc, options = {}) {
  await loc.waitFor({state: 'attached', ...options});
  if (!await loc.evaluate(e => e.matches('.hot') && !!e.querySelector(':scope > rect'))) return loc.click(options);
  const until = Date.now() + (options.timeout || 5000);
  for (;;) {
    // swipe to it, then make sure it is what is really under the finger
    const p = await loc.evaluate(e => { const r = e.querySelector(':scope > rect'); r.scrollIntoView({block: 'nearest', inline: 'center'}); const b = r.getBoundingClientRect(), x = b.x + b.width / 2, y = b.y + b.height / 2; return e.contains(document.elementFromPoint(x, y)) ? {x, y} : null; });
    if (p) return loc.page().mouse.click(p.x, p.y);
    if (Date.now() > until) throw new Error(`something covers "${await loc.getAttribute('aria-label')}"`);
    await loc.page().waitForTimeout(100);
  }
}
/* Does one step of a day's walkthrough. */
export async function playStep(page, s) {
  const times = s.times || 1, item = n => page.locator(`.inv button[aria-label^="${n}"]`).first();
  if (s.click) for (let i = 0; i < times; i++) await clickOn(page.locator(`[aria-label="${s.click.replace(/"/g, '\\"')}"]`).first(), {timeout: 4000});
  else if (s.press) for (let i = 0; i < times; i++) await page.getByRole('button', {name: s.press, exact: true}).first().click({timeout: 4000});
  else if (s.select) await item(s.select).click({timeout: 4000});
  else if (s.back) await page.getByRole('button', {name: '← Back to room'}).click({timeout: 4000});
  else if (s.turn) for (let i = 0; i < times; i++) { await page.getByRole('button', {name: 'Turn ' + s.turn}).click({timeout: 4000}); await page.waitForTimeout(80); }
  else if (s.key) { const el = page.locator(`[aria-label="${s.on}"]`).first(); await el.focus(); for (let i = 0; i < times; i++) await el.press(s.key); }
  else if (s.wait) await page.waitForTimeout(s.wait);
  else if (s.expect) await page.getByText(s.expect, {exact: false}).first().waitFor({state: 'visible', timeout: 4000});
  else if (s.expectItem) await item(s.expectItem).waitFor({timeout: 3000});
  else if (s.expectWall) await page.locator('.wn', {hasText: s.expectWall}).waitFor({timeout: 3000});
  else throw new Error('the tests do not know this step: ' + JSON.stringify(s));
}
export async function open({engine = 'chromium', mobile = false, problems = [], ...options} = {}) {
  const pw = playwright(), browser = await pw[engine].launch();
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
