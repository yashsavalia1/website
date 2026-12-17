#!/usr/bin/env node
/* Builds the playable site from days/, props/ and engine/. Needs only node.
 *   node tools/site.mjs <output folder> [--gallery] [--drafts]
 * Every day is checked first. Any problem stops the build, so a bad day never goes live. */
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {loadLibrary, packLibrary} from './lib.mjs';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const Core = createRequire(import.meta.url)('../engine/core.js');
const URL_BASE = 'https://yashsavalia.com/the-daily-room/';
const pad3 = n => String(n).padStart(3, '0');
const hash = s => createHash('sha256').update(s).digest('hex').slice(0, 10);
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');

/* files: puzzle files to include; leave out to take everything in days/ (and drafts/, when asked) */
export function buildSite(out, {files, gallery = false, drafts = false} = {}) {
  const real = !files, problems = [];
  files ||= ['days', ...(drafts ? ['drafts'] : [])].map(d => path.join(root, d)).filter(d => fs.existsSync(d)).flatMap(d => fs.readdirSync(d).filter(f => /^\d+\.json$/.test(f)).map(f => path.join(d, f)));
  const L = loadLibrary(), lib = packLibrary(L);
  problems.push(...L.errors);
  const days = files.map(f => {
    const name = path.basename(f), bad = m => problems.push(`${name}: ${m}`);
    let P;
    try { P = JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { bad('not valid JSON: ' + e.message); return null; }
    Core.validate(P, lib).errors.forEach(bad);
    if (real) {
      if (name !== pad3(P.number) + '.json') bad(`"number" is ${P.number}, so the file should be called ${pad3(P.number)}.json`);
      if (!/^\d{4}-\d\d-\d\d$/.test(P.date || '') || isNaN(Date.parse(P.date))) bad('needs "date": "YYYY-MM-DD"');
      if (!(P.walkthrough || []).length) bad('needs a "walkthrough", so it can be tested');
      if (P.door && P.door.prop && !lib.props[P.door.prop]) bad(`door.prop "${P.door.prop}" is not in the library`);
    }
    return P;
  }).filter(Boolean).sort((a, b) => b.number - a.number);
  if (!days.length) problems.push('there are no days');
  if (real) days.forEach((d, i) => { const older = days[i + 1]; if (older && !(d.date > older.date)) problems.push(`${pad3(d.number)}.json: its date must be later than day ${older.number}'s (${older.date})`); });
  if (problems.length) throw new Error(problems.join('\n'));

  fs.rmSync(out, {recursive: true, force: true});
  fs.mkdirSync(path.join(out, 'days'), {recursive: true});
  const write = (name, text) => { fs.writeFileSync(path.join(out, name), text); return `${name}?v=${hash(text)}`; };
  const read = f => fs.readFileSync(path.join(root, 'engine', f), 'utf8');
  const css = write('page.css', read('engine.css'));
  const react = write('react.js', read('vendor/react.production.min.js') + '\n' + read('vendor/react-dom.production.min.js'));
  const app = write('app.js', ['kits.js', 'core.js', 'engine.js'].map(read).join('\n'));
  const props = write('props.json', JSON.stringify(lib));
  for (const f of ['icon.svg', 'card.png']) if (fs.existsSync(path.join(root, 'engine', f))) fs.copyFileSync(path.join(root, 'engine', f), path.join(out, f));
  const list = days.map(({walkthrough, ...P}) => ({n: P.number, title: P.title, date: P.date, door: P.door, file: write(`days/${pad3(P.number)}.json`, JSON.stringify(P))}));

  const about = 'A new hand-drawn escape room every day. Search the room, solve the puzzles, find the way out.';
  const page = mode => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>The Daily Room</title>
<meta name="description" content="${esc(about)}">
<meta property="og:title" content="The Daily Room">
<meta property="og:description" content="${esc(about)}">
<meta property="og:image" content="${URL_BASE}card.png">
<meta property="og:url" content="${URL_BASE}">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#1c2327">
<link rel="icon" type="image/svg+xml" href="icon.svg">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="preload" href="${props}" as="fetch" crossorigin>
<link rel="stylesheet" href="${css}">
</head>
<body>
<div id="root"><p class="boot">Opening the room…</p></div>
<noscript><p class="boot">The Daily Room is a game, so it needs JavaScript.</p></noscript>
<script type="application/json" id="site">${JSON.stringify({mode, props, days: list}).replace(/</g, '\\u003c')}</script>
<script src="${react}" defer></script>
<script src="${app}" defer></script>
</body>
</html>
`;
  write('index.html', page('play'));
  if (gallery) write('gallery.html', page('gallery'));
  return list;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const out = process.argv.slice(2).find(a => !a.startsWith('--'));
  if (!out) { console.error('usage: node tools/site.mjs <output folder> [--gallery]'); process.exit(1); }
  try { const l = buildSite(path.resolve(out), {gallery: process.argv.includes('--gallery'), drafts: process.argv.includes('--drafts')}); console.log(`built ${l.length} days into ${out}; latest is #${l[0].n} ${l[0].title}`); }
  catch (e) { console.error(e.message); process.exit(1); }
}
