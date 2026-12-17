#!/usr/bin/env node
/* Check props and draw contact sheets.
 *   node tools/props.mjs                      check every category
 *   node tools/props.mjs furniture            check one category
 *   node tools/props.mjs furniture --sheets   also render PNG contact sheets (12 props each) into props/_sheets/
 * Exit code 1 when anything is wrong. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {loadLibrary, packLibrary, PROPS_DIR} from './lib.mjs';
const require = createRequire(import.meta.url);
const here = path.dirname(fileURLToPath(import.meta.url)), rootDir = path.resolve(here, '..');
const Core = require('../engine/core.js');
const args = process.argv.slice(2);
const only = args.find(a => !a.startsWith('--'));
const lib = loadLibrary(PROPS_DIR, only);
const problems = [...lib.errors], notes = [];
const ANCHORS = ['floor', 'wall', 'table', 'ceiling', 'item', 'room', 'scene'];
const STATE_PARAMS = ['open', 'on', 'lit', 'filled', 'value', 'angle', 'k', 'empty', 'broken', 'show', 'text'];
const ids = Object.entries(lib.props).filter(([, p]) => !only || p.category === only);
if (only && !ids.length) problems.push(`no props in category "${only}" (files: ${Object.keys(lib.files).join(', ') || 'none'})`);

for (const [id, p] of ids) {
  const at = `${p.category}.${id}`;
  if (!/^[a-z][A-Za-z0-9]*$/.test(id)) problems.push(`${at}: id must be camelCase letters and digits`);
  if (!p.name) problems.push(`${at}: needs "name"`);
  if (!ANCHORS.includes(p.anchor)) problems.push(`${at}: "anchor" must be one of ${ANCHORS.join(', ')}`);
  if (!Array.isArray(p.size) || p.size.length !== 2 || p.size.some(n => typeof n !== 'number' || n <= 0)) problems.push(`${at}: "size" must be [width, height]`);
  if (!Array.isArray(p.g) || !p.g.length) problems.push(`${at}: "g" must be a non-empty list of drawing nodes`);
  if (!Array.isArray(p.tags) || !p.tags.length) problems.push(`${at}: needs "tags"`);
  if (!p.desc) notes.push(`${at}: no "desc"`);
  if (p.params && typeof p.params !== 'object') problems.push(`${at}: "params" must be an object`);
  for (const v of p.variants || []) for (const k of Object.keys(v)) if (!(p.params || {})[k] && (p.params || {})[k] !== 0 && (p.params || {})[k] !== false && (p.params || {})[k] !== '') if (!(k in (p.params || {}))) problems.push(`${at}: variant sets "${k}" which is not in params`);
  if (p.count !== undefined) {
    if (!(p.params && 'k' in p.params)) problems.push(`${at}: a symbol set (count) needs a "k" param`);
    if (!Array.isArray(p.names) || p.names.length !== p.count) problems.push(`${at}: a symbol set needs "names" with ${p.count} entries`);
  }
  for (const k of Object.keys(p.params || {})) if (/^(open|on|lit)$/.test(k) && typeof p.params[k] !== 'boolean') problems.push(`${at}: state param "${k}" must default to a boolean`);
  const raw = JSON.stringify(p.g || []);
  const hex = raw.match(/"#[0-9a-fA-F]{3,8}"/g) || [];
  if (hex.length > 6) notes.push(`${at}: ${hex.length} raw hex colours; prefer palette names or params`);
  for (const m of raw.match(/"(?:fill|stroke)":"([a-zA-Z]+)"/g) || []) {
    const name = m.split(':')[1].replace(/"/g, '');
    if (!['none', 'transparent', 'currentColor'].includes(name) && !(name in lib.palette)) problems.push(`${at}: colour "${name}" is not in the palette (props/_base.json)`);
  }
  if (raw.length > 9000) notes.push(`${at}: large drawing (${(raw.length / 1024).toFixed(1)} KB)`);
}
// drawing checks: run the puzzle validator over a fake room that uses every prop and variant
const fake = {title: 'check', walls: [{id: 'w', name: 'w', g: ids.flatMap(([id, p]) => (p.variants && p.variants.length ? p.variants : [{}]).map(v => ({use: id, with: v})))}], views: {}};
const symOwn = Object.fromEntries(ids.map(([id, p]) => [id, {params: p.params || {}, g: p.g || []}]));
const rep = Core.validate({...fake, symbols: symOwn}, packLibrary(lib));
for (const e of rep.errors) problems.push(e);
for (const w of rep.warnings) if (!/is never used|no goals|cannot be won/.test(w)) problems.push(w);

let sheetMsg = '';
if (args.includes('--sheets') && !problems.length) {
  const out = path.join(PROPS_DIR, '_sheets');
  fs.mkdirSync(out, {recursive: true});
  const site = fs.mkdtempSync(path.join(os.tmpdir(), 'daily-room-gallery-'));
  process.env.DE_ONLY = only || '';
  const {buildSite} = await import('./site.mjs'), {serve, open} = await import('../tests/serve.mjs');
  buildSite(site, {files: [path.join(rootDir, 'tests/rooms/test-bench.json')], gallery: true});
  const server = await serve(site), errs = [];
  const {browser, page: pg} = await open({problems: errs, viewport: {width: 1600, height: 900}});
  const cats = only ? [only] : Object.keys(lib.files);
  const made = [];
  for (const cat of cats) {
    const n = lib.files[cat].length;
    for (let from = 0; from < n; from += 12) {
      await pg.goto(`${server.url}gallery.html?sheet=1&bounds=1&cat=${encodeURIComponent(cat)}&from=${from}&n=12`);
      await pg.locator('.pcard').first().waitFor();
      const f = path.join(out, `${cat}-${String(from / 12 + 1).padStart(2, '0')}.png`);
      await pg.screenshot({path: f, fullPage: true});
      made.push(f);
    }
  }
  await browser.close();
  server.close(); fs.rmSync(site, {recursive: true, force: true});
  if (errs.length) problems.push(...errs.map(e => 'render error: ' + e));
  sheetMsg = `\nsheets (red dashed box = declared size, red dot = anchor point):\n  ` + made.join('\n  ');
}
for (const n of notes) console.log('note: ', n);
if (problems.length) { console.log(problems.map(p => 'PROBLEM: ' + p).join('\n')); console.log(`\n${problems.length} problems in ${ids.length} props`); process.exit(1); }
console.log(`OK: ${ids.length} props${only ? ' in ' + only : ''} pass${sheetMsg}`);
