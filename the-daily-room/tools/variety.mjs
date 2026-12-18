#!/usr/bin/env node
/* Same shape, different everything else: compares all days and drafts, and fails on repeats
 * and on locks that can be swept before their clue exists.
 *   node tools/variety.mjs */
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), bad = [];
const days = ['days', 'drafts'].map(d => path.join(root, d)).filter(d => fs.existsSync(d)).flatMap(d => fs.readdirSync(d).filter(f => /^\d+\.json$/.test(f)).map(f => JSON.parse(fs.readFileSync(path.join(d, f), 'utf8')))).sort((a, b) => a.number - b.number);
const KEYS = ['click', 'press', 'select', 'back', 'turn', 'key'];
const rows = days.map(P => {
  const objs = P.objects || [], locks = objs.map(o => o.needs ? {type: 'items'} : typeof o.lock === 'string' ? {type: o.lock} : o.lock).filter(l => l && l.type);
  const ids = (P.goals || []).map(g => g.object ? (objs.find(o => o.id === g.object) || {}).hints || [] : g.hints || []);
  return {n: P.number, title: P.title, goals: ids.length, hints: ids.every(h => h.length === 3), walls: P.walls.length,
    inputs: (P.walkthrough || []).filter(s => KEYS.some(k => k in s)).reduce((a, s) => a + (s.times || 1), 0),
    room: (JSON.stringify(P.room || {}).match(/"use":\s*"(\w+)"/) || [])[1] || 'drawn', font: ((P.theme || {}).fonts || {}).display, bg: ((P.theme || {}).ui || {}).bg,
    locks: locks.map(l => l.type).sort(), answers: locks.filter(l => l.answer !== undefined).map(l => l.type + ':' + JSON.stringify(l.answer)),
    sets: [...new Set(locks.map(l => l.symbol).filter(Boolean))], props: new Set(objs.filter(o => o.kit !== 'scenery').map(o => o.prop)), exit: (objs.find(o => o.kit === 'exit' || o.exit) || {}).prop || 'drawn'};
});
for (const r of rows) {
  console.log(`#${r.n} ${r.title}: ${r.walls} walls, ${r.goals} goals, ${r.inputs} inputs, ${r.room}, ${r.exit}, [${r.locks.join(' ')}]${r.sets.length ? ' symbols: ' + r.sets.join(' ') : ''}`);
  if (r.goals !== 7) bad.push(`#${r.n} has ${r.goals} goals, not 7`);
  if (r.walls !== 4) bad.push(`#${r.n} has ${r.walls} walls, not 4`);
  if (!r.hints) bad.push(`#${r.n}: every goal needs exactly 3 hints`);
  if (r.inputs < 60 || r.inputs > 125) bad.push(`#${r.n} takes ${r.inputs} inputs; keep it between 60 and 125`);
}
// a lock with few settings must wait for its clue (requires or when), or it can be swept from the start
const KEYPAD = L => (L.keys || []).length || (L.symbol ? L.count || (SETS[L.symbol] || {}).count || 6 : 10);
const SETS = Object.assign({}, ...fs.readdirSync(path.join(root, 'props')).filter(f => /^[a-z]+\.json$/.test(f)).map(f => JSON.parse(fs.readFileSync(path.join(root, 'props', f), 'utf8')).props));
const SETTINGS = {symbols: L => (L.count || (SETS[L.symbol] || {}).count || 6) ** [].concat(L.answer).length, code: L => 10 ** String(L.answer).length, letters: L => 26 ** String(L.answer).length, keypad: L => KEYPAD(L) ** [].concat(L.symbol ? L.answer : String(L.answer).split('')).length,
  time: L => 720 / (L.step || 5), dial: L => 360 / (L.step || 30), rotate: L => 360 / (L.step || 90), slider: L => ((L.max ?? 10) - (L.min ?? 0)) / (L.step ?? 1) + 1,
  switches: L => 2 ** [].concat(L.answer).length};
for (const P of days) for (const o of P.objects || []) {
  const L = typeof o.lock === 'string' ? {type: o.lock} : o.lock;
  if (!L || !SETTINGS[L.type] || o.requires || L.requires || o.when) continue;
  const n = Math.round(SETTINGS[L.type](L));
  if (n <= 200) bad.push(`#${P.number} ${o.id}: a ${L.type} lock with only ${n} settings is open to tries from the start; give it "requires" (the state its clue appears in)`);
}
// Past rooms draws each day's door with the site's colours, so a room's own colour names turn black there
const BASE = fs.readFileSync(path.join(root, 'props', '_base.json'), 'utf8');
for (const P of days) for (const [k, v] of Object.entries((P.door || {}).with || {}))
  if (typeof v === 'string' && !['text', 'scene', 'label', 'subject'].includes(k) && /^[a-z][a-zA-Z]*$/.test(v) && !BASE.includes(`"${v}"`)) bad.push(`#${P.number} door.${k} is "${v}", a colour only this room knows; Past rooms will draw it black. Use a library colour or a #hex`);
rows.forEach((a, i) => rows.slice(i + 1).forEach(b => {
  const both = `#${a.n} and #${b.n}`;
  for (const k of ['room', 'font', 'bg', 'exit']) if (a[k] && a[k] !== 'drawn' && a[k] === b[k]) bad.push(`${both} share the same ${k}: ${a[k]}`);
  for (const x of a.answers) if (b.answers.includes(x)) bad.push(`${both} share an answer: ${x}`);
  for (const x of a.sets) if (b.sets.includes(x)) bad.push(`${both} share a symbol set: ${x}`);
  if (a.locks.length && a.locks.join() === b.locks.join()) bad.push(`${both} use exactly the same mix of locks`);
  const same = [...a.props].filter(p => b.props.has(p)); if (same.length > 3) bad.push(`${both} share ${same.length} interactive props: ${same.join(', ')}`);
}));
if (bad.length) { console.log('\n' + bad.map(b => 'REPEAT OR OFF-SIZE: ' + b).join('\n')); process.exit(1); }
console.log(`\nOK: ${rows.length} days, all the same size and all different`);
