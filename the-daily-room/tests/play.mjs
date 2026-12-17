#!/usr/bin/env node
/* Plays a day's "walkthrough" in a real browser, with real clicks, and fails on any problem.
 *   node tests/play.mjs days/002.json [--mobile] [--browser webkit|firefox] [--shots dir] [--settle ms] */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {buildSite} from '../tools/site.mjs';
import {serve, open, playStep} from './serve.mjs';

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
  const desc = JSON.stringify(s);
  try {
    await playStep(page, s);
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
