#!/usr/bin/env node
/* Plays a day's "walkthrough" in a real browser, with real clicks, and fails on any problem.
 *   node tests/play.mjs days/002.json [--mobile] [--browser webkit|firefox] [--shots dir] [--settle ms] */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {buildSite} from '../tools/site.mjs';
import {serve, open} from './serve.mjs';

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const file = path.resolve(args[0]);
const puzzle = JSON.parse(fs.readFileSync(file, 'utf8'));
const mobile = args.includes('--mobile'), shots = opt('--shots', null);
const steps = puzzle.walkthrough || [];
if (shots) fs.mkdirSync(shots, {recursive: true});
const site = fs.mkdtempSync(path.join(os.tmpdir(), 'daily-room-'));
buildSite(site, {files: [file]});
const server = await serve(site);
const {browser, page, problems} = await open({engine: opt('--browser', 'chromium'), mobile});
await page.goto(server.url);
await page.getByRole('button', {name: 'ENTER THE ROOM'}).click();
await page.waitForTimeout(300);

const t0 = Date.now();
let n = 0;
const snap = async label => { if (shots) await page.screenshot({path: path.join(shots, String(n).padStart(3, '0') + '-' + label.replace(/[^\w]+/g, '_').slice(0, 40) + '.png')}); };
await snap('start');
for (const s of steps) {
  n++;
  const times = s.times || 1;
  const desc = JSON.stringify(s);
  try {
    if (s.click) for (let i = 0; i < times; i++) await page.locator(`[aria-label="${s.click.replace(/"/g, '\\"')}"]`).first().click({timeout: 4000});
    else if (s.press) for (let i = 0; i < times; i++) await page.getByRole('button', {name: s.press, exact: true}).first().click({timeout: 4000});
    else if (s.select) await page.locator(`.inv button[aria-label^="${s.select}"]`).first().click({timeout: 4000});
    else if (s.back) await page.getByRole('button', {name: '← Back to room'}).click({timeout: 4000});
    else if (s.turn) for (let i = 0; i < times; i++) { await page.getByRole('button', {name: s.turn === 'left' ? 'Turn left' : 'Turn right'}).click({timeout: 4000}); await page.waitForTimeout(80); }
    else if (s.key) { const el = page.locator(`[aria-label="${s.on}"]`).first(); await el.focus(); for (let i = 0; i < times; i++) await el.press(s.key); }
    else if (s.wait) await page.waitForTimeout(s.wait);
    else if (s.expect) await page.getByText(s.expect, {exact: false}).first().waitFor({state: 'visible', timeout: 4000});
    else if (s.expectItem) await page.locator(`.inv button[aria-label^="${s.expectItem}"]`).first().waitFor({timeout: 3000});
    else if (s.expectWall) await page.locator('.wn', {hasText: s.expectWall}).waitFor({timeout: 3000});
    await page.waitForTimeout(+opt('--settle', 60));
    if (!s.wait && !s.expect && !s.expectItem && !s.expectWall) await snap(Object.values(s)[0] + '');
  } catch (e) {
    problems.push(`step ${n} ${desc} failed: ${e.message.split('\n')[0]}`);
    await page.screenshot({path: (shots || os.tmpdir()) + `/FAIL-${n}.png`});
    break;
  }
}
await snap('end');
const secs = ((Date.now() - t0) / 1000).toFixed(1);
await browser.close(); server.close(); fs.rmSync(site, {recursive: true, force: true});
if (!steps.length) problems.push('there is no walkthrough');
if (problems.length) { console.log(`FAIL ${path.basename(file)}${mobile ? ' (phone)' : ''} after ${n}/${steps.length} steps:\n  ` + problems.join('\n  ')); process.exit(1); }
console.log(`PASS ${path.basename(file)}${mobile ? ' (phone)' : ''}: ${steps.length} walkthrough steps played to the results screen in ${secs}s, no errors`);
