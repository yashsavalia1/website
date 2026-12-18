#!/usr/bin/env node
/* Checks the page around the rooms: latest day, past rooms, sharing, and what the browser remembers.
 *   node tests/site.mjs [--drafts] [--shots dir]    --drafts adds the unreleased rooms, so Past rooms has pages */
import assert from 'node:assert';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {buildSite} from '../tools/site.mjs';
import {serve, open, playStep} from './serve.mjs';
const i = process.argv.indexOf('--shots'), shots = i > 0 ? process.argv[i + 1] : null;
if (shots) fs.mkdirSync(shots, {recursive: true});
const out = fs.mkdtempSync(path.join(os.tmpdir(), 'daily-room-site-'));
// with drafts there are more than ten days, so Past rooms has pages
const drafts = process.argv.includes('--drafts');
const days = buildSite(path.join(out, 'the-daily-room'), {gallery: false, drafts}), latest = days[0], first = days[days.length - 1];
const PAGE = 10, pages = Math.ceil(days.length / PAGE);
assert(!fs.readFileSync(path.join(out, 'the-daily-room', latest.file.split('?')[0]), 'utf8').includes('"walkthrough"'), 'the solution is published with the day');
const server = await serve(out), home = server.url + 'the-daily-room/';

for (const mobile of [false, true]) {
  const {browser, ctx, page, problems} = await open({mobile, permissions: ['clipboard-read', 'clipboard-write']});
  await page.addInitScript(() => { navigator.share = undefined; });
  const snap = n => shots && page.screenshot({path: path.join(shots, `${mobile ? 'phone' : 'desktop'}-${n}.png`)});
  const h1 = t => page.getByRole('heading', {level: 1, name: t, exact: true}).waitFor({timeout: 5000});
  await page.goto(home); await h1(latest.title); await page.waitForTimeout(400); await snap('1-start');
  assert.equal(await page.getByText(/puzzle JSON|Load puzzle|state inspector|Check this puzzle/i).count(), 0, 'debug options are showing');

  await page.getByRole('link', {name: 'Past rooms'}).click(); await h1('Past rooms');
  assert.equal(await page.locator('.past li').count(), Math.min(PAGE, days.length), 'past rooms does not show a page of rooms');
  assert.equal(await page.locator('.pager').count(), pages > 1 ? 1 : 0, 'pages are missing or not needed');
  await snap('2-past');
  const scroll = () => page.evaluate(() => { const e = document.querySelector('.past'); return {top: e.scrollTop, max: e.scrollHeight - e.clientHeight}; });
  if (pages > 1) {
    // changing page keeps the scroll where it was, so Older can be pressed again and again from the bottom
    await page.evaluate(() => { const e = document.querySelector('.past'); e.scrollTop = e.scrollHeight; });
    await page.getByRole('link', {name: 'Older →'}).click(); await page.getByText(`Page 2 of ${pages}`).waitFor();
    const at = await scroll(); assert(at.top > 0 && at.top >= at.max - 2, `page 2 jumped to the top (scroll ${at.top} of ${at.max})`);
    // a room opened from page 2 leads back to page 2
    await page.locator('.past li a').first().click(); await page.getByRole('button', {name: 'ENTER THE ROOM'}).waitFor();
    await page.getByRole('link', {name: 'Past rooms'}).click(); await page.getByText(`Page 2 of ${pages}`).waitFor();
    await page.goto(home + '#past-1'); await page.getByText(`Page 1 of ${pages}`).waitFor();
  }
  for (let n = 2; n <= pages; n++) { await page.getByRole('link', {name: 'Older →'}).click(); await page.getByText(`Page ${n} of ${pages}`).waitFor(); }
  assert(page.url().endsWith(pages > 1 ? '#past-' + pages : '#past'));
  assert.equal(await page.locator('.past li').count(), days.length - (pages - 1) * PAGE, 'the last page lists the wrong rooms');
  if (pages > 1) { await page.getByRole('link', {name: '← Newer'}).click(); await page.getByText(`Page ${pages - 1} of ${pages}`).waitFor(); await page.goto(home + '#past-' + pages); await h1('Past rooms'); }
  await page.getByRole('link', {name: first.title}).click(); await h1(first.title);
  assert(page.url().endsWith('#day-' + first.n));
  await page.getByRole('link', {name: 'Latest room'}).click(); await h1(latest.title);
  await page.goto(home + '#day-999'); await page.reload(); await h1(latest.title);

  // play the latest day, with one hint on its first step
  const steps = JSON.parse(fs.readFileSync(new URL(`../${drafts && !fs.existsSync(new URL(`../days/${String(latest.n).padStart(3, '0')}.json`, import.meta.url)) ? 'drafts' : 'days'}/${String(latest.n).padStart(3, '0')}.json`, import.meta.url))).walkthrough;
  await page.getByRole('button', {name: 'ENTER THE ROOM'}).click();
  await page.getByRole('button', {name: 'Hint', exact: true}).click(); await page.getByRole('button', {name: /Reveal hint 1/}).click(); await page.getByRole('button', {name: 'Close'}).click();
  await page.getByRole('button', {name: 'Turn sound off'}).click();
  for (const s of steps) await playStep(page, s);
  await page.getByRole('button', {name: 'SHARE'}).click({timeout: 15000});
  await page.getByText('Copied.').waitFor(); await snap('3-results');
  const text = await page.evaluate(() => navigator.clipboard.readText());
  if (!mobile) console.log(text.replace(/^/gm, '  | '));
  assert.match(text, new RegExp(`^The Daily Room #${latest.n}\\n.+\\n🟨(🟩)+\\n⏱ \\d+:\\d\\d · 💡 1 hint\\n${home}#day-${latest.n}$`, 'u'));

  await page.reload(); await page.getByText(/You escaped this room in .* with 1 hint\./).waitFor(); await snap('4-solved');
  await page.evaluate(() => navigator.clipboard.writeText(''));
  await page.getByRole('button', {name: 'Share your result'}).click(); await page.getByText('Copied.').waitFor();
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), text, 'sharing from the room page gives a different text');
  await page.getByRole('link', {name: 'Past rooms'}).click(); await h1('Past rooms'); await page.goto(home + '#past-1'); await page.getByText(/Escaped in/).waitFor(); await snap('5-past-solved');
  await page.goto(home); await page.getByRole('button', {name: 'ENTER THE ROOM'}).click(); await page.getByRole('button', {name: 'Turn sound on'}).waitFor();
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, 'the page scrolls sideways');
  assert.deepEqual(problems, []);
  await browser.close();
  console.log(`PASS ${mobile ? 'phone' : 'desktop'}: latest day, past rooms, share, remembered result and sound`);
}
server.close(); fs.rmSync(out, {recursive: true, force: true});
