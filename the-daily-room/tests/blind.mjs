#!/usr/bin/env node
/* Plays a room the way a person does: you get a picture and the things you can click, never the solution.
 *   node tests/blind.mjs start days/002.json [--mobile]   -> prints an id
 *   node tests/blind.mjs <id> look
 *   node tests/blind.mjs <id> click "Flour sack" [times]
 *   node tests/blind.mjs <id> keys "Safe dial" ArrowRight 3     dials, sliders and things you turn
 *   node tests/blind.mjs <id> hold "Hold the pump" 2000         press and hold, in ms
 *   node tests/blind.mjs <id> hint                              reveal the next hint
 *   node tests/blind.mjs <id> end                               close and print a summary
 * Several actions at once: node tests/blind.mjs <id> do '[["click","Till"],["click","Turn wheel 1 up",3]]' */
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {buildSite} from '../tools/site.mjs';
import {serve, open, clickOn} from './serve.mjs';
const me = fileURLToPath(import.meta.url), [cmd, ...rest] = process.argv.slice(2);
const info = id => path.join(os.tmpdir(), `daily-room-blind-${id}.json`);

if (cmd === 'start') {
  const id = Math.random().toString(36).slice(2, 7);
  spawn(process.execPath, [me, 'daemon', id, path.resolve(rest[0]), ...rest.slice(1)], {detached: true, stdio: 'ignore'}).unref();
  for (let i = 0; i < 100 && !fs.existsSync(info(id)); i++) await new Promise(r => setTimeout(r, 200));
  console.log('id: ' + id); await ask(id, ['look']);
} else if (cmd === 'daemon') await daemon(...rest);
else if (!cmd || !rest.length) { console.error('see the top of tests/blind.mjs'); process.exit(1); }
else await ask(cmd, rest);

async function ask(id, args) {
  const {port} = JSON.parse(fs.readFileSync(info(id), 'utf8'));
  const r = await fetch(`http://127.0.0.1:${port}/`, {method: 'POST', body: JSON.stringify(args)});
  console.log(await r.text());
}
async function daemon(id, file, ...flags) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'daily-room-blind-')), shots = path.join(dir, 'shots'), log = [];
  fs.mkdirSync(shots); buildSite(path.join(dir, 'site'), {files: [file]});
  const site = await serve(path.join(dir, 'site'));
  const {browser, page, problems} = await open({mobile: flags.includes('--mobile'), ...(flags.includes('--mobile') ? {} : {viewport: {width: 1100, height: 760}})});
  await page.goto(site.url); await page.locator('.intro').waitFor();
  let shot = 0, hints = 0, actions = 0;
  const find = name => page.locator('button, [role=button], [role=slider], input, a').and(page.locator(`[aria-label="${name.replace(/"/g, '\\"')}"]`)).or(page.getByRole('button', {name, exact: true})).first();
  const look = async () => {
    await page.waitForTimeout(350);
    const f = path.join(shots, String(++shot).padStart(3, '0') + '.png'); await page.screenshot({path: f});
    const seen = await page.evaluate(() => {
      const view = document.querySelector('.view'), out = [];
      for (const e of document.querySelectorAll('button, [role=button], [role=slider], input')) {
        if (view && !view.contains(e) && e.closest('main')) continue;
        if (e.disabled || !e.getClientRects().length) continue;
        out.push((e.getAttribute('aria-label') || e.textContent || '').trim());
      }
      const t = q => [...document.querySelectorAll(q)].map(e => e.innerText.trim()).filter(Boolean).join(' / ');
      return {can: [...new Set(out)].filter(x => x && !/^(Restart|Turn sound)/.test(x)), caption: t('.view .cap'), message: t('.msg'), wall: t('.wn'), closeup: t('.vbar h2'), hints: t('.pop2 li'), page: t('.intro, .card')};
    });
    return [`picture: ${f}`, ...Object.entries({wall: seen.wall, closeup: seen.closeup, caption: seen.caption, message: seen.message, hints: seen.hints, page: seen.page}).filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`), 'you can click: ' + seen.can.join(' | '), `(${actions} actions, ${hints} hints so far)`, ...(problems.length ? ['PAGE ERRORS: ' + problems.join('; ')] : [])].join('\n');
  };
  const act = async ([what, name, a, b]) => {
    if (what === 'look') return;
    actions++; log.push([what, name, a, b].filter(x => x !== undefined).join(' '));
    if (what === 'click') for (let i = 0; i < (+a || 1); i++) await clickOn(find(name), {timeout: 2500});
    else if (what === 'keys') { const e = find(name); await e.focus(); for (let i = 0; i < (+b || 1); i++) await e.press(a); }
    else if (what === 'hold') { await find(name).hover(); await page.mouse.down(); await page.waitForTimeout(+a || 1600); await page.mouse.up(); }
    else if (what === 'hint') { hints++; if (!await page.locator('.pop2').count()) await page.locator('.hintw > button').click(); const r = page.getByRole('button', {name: /^Reveal hint/}); if (await r.count()) await r.click(); else { hints--; } }
    else throw new Error(`unknown action "${what}"`);
  };
  const srv = http.createServer(async (q, r) => {
    let body = ''; for await (const c of q) body += c;
    const args = JSON.parse(body); let note = '';
    if (args[0] === 'end') {
      const done = await page.locator('.card').waitFor({timeout: 7000}).then(() => true, () => false);
      r.end(`${done ? 'ESCAPED' : 'DID NOT ESCAPE'} with ${actions} actions and ${hints} hints\nactions:\n${log.join('\n')}`);
      await browser.close(); fs.rmSync(info(id)); process.exit(0);
    }
    try { for (const x of args[0] === 'do' ? JSON.parse(args[1]) : [args]) await act(x); } catch (e) { note = `THAT DID NOT WORK (${e.message.split('\n')[0]}). Check the list below.\n`; }
    r.end(note + await look());
  });
  srv.listen(0, '127.0.0.1', () => fs.writeFileSync(info(id), JSON.stringify({port: srv.address().port})));
  setTimeout(() => process.exit(0), 3 * 3600e3);
}
