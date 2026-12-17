#!/usr/bin/env node
/* Proves every library prop works as the mechanics it supports.
 *   node tests/kits.mjs [category]
 * 1. every prop + every lock type that fits its params must validate
 * 2. every container, socket and switch is operated with real clicks in a generated room */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createRequire} from 'node:module';
import {execFile} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {loadLibrary, packLibrary} from '../tools/lib.mjs';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const Core = createRequire(import.meta.url)('../engine/core.js');
const only = process.argv[2];
const L = loadLibrary(), lib = packLibrary(L);
const props = Object.entries(lib.props).filter(([, p]) => !only || p.category === only);
const at = p => ({floor: [500, 545], table: [500, 440], ceiling: [500, 20]}[p.anchor] || [500, 300]);
const room = (objects, walls, extra = {}) => ({engine: '1.0', number: 999, title: 'Kit test', story: {intro: ['Test.']}, walls: walls.map(id => ({id, name: id, g: []})), objects, views: {}, ...extra});
const bad = [];

let combos = 0;
for (const [id, p] of props) {
  const P = p.params || {}, v = P.value, locks = [];
  if (Array.isArray(v) && v.every(n => typeof n === 'number')) locks.push({type: 'code', answer: '314'}, {type: 'switches', answer: [1, 0, 1]}, {type: 'keypad', answer: '31'},
    ...('symbol' in P ? [{type: 'symbols', symbol: 'signalFlag', answer: [1, 2, 3]}, {type: 'tiles', symbol: 'signalFlag', rows: 2, cols: 2}] : []));
  if (typeof v === 'number') locks.push({type: 'time', answer: '8:20'}, {type: 'slider', answer: 4});
  if ('angle' in P) locks.push({type: 'dial', answer: 90}, {type: 'rotate', answer: 90});
  if ('open' in P) locks.push({type: 'none'}, {type: 'key', item: 'brassKey'}, {type: 'hold'}, {type: 'condition', when: 'true'});
  for (const lock of locks) {
    combos++;
    const rep = Core.validate(room([{id: 'o', prop: id, wall: 'w', at: at(p), lock}], ['w']), lib);
    for (const e of rep.errors) bad.push(`${id} + ${lock.type}: ${e}`);
  }
}
console.log(`${combos} prop and lock pairs validated`);

const jobs = [];
for (const [id, p] of props) {
  const P = p.params || {}, label = `Test ${id}`, base = {prop: id, at: at(p), label};
  if ('open' in P && p.slots && p.slots.inside) jobs.push({o: {...base, lock: 'none', contains: ['brassKey']}, steps: [{click: label}, {press: 'OPEN'}, {press: 'COLLECT'}, {back: true}]});
  else if ('open' in P) jobs.push({o: {...base, kit: 'container', lock: 'none'}, steps: [{click: label}, {press: 'OPEN'}, {back: true}]});
  if ('filled' in P) { const n = p.capacity || 1; jobs.push({o: {...base, needs: {goldCoin: n}}, coins: n, steps: [{click: label}, ...Array(n).fill(0).flatMap(() => [{select: 'Gold coin'}, {click: `Slots of the ${label.toLowerCase()}`}]), {back: true}]}); }
  if ('on' in P || 'lit' in P) jobs.push({o: {...base, kit: 'switch'}, steps: [{click: label}]});
}
const size = 24, tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'daily-room-kits-'));
const run = (...a) => new Promise(r => execFile('node', a, {cwd: root, maxBuffer: 1e8}, (e, out, err) => r({ok: !e, out: out + err})));
const batches = [];
for (let i = 0; i < jobs.length; i += size) batches.push(jobs.slice(i, i + size));
const play = async (b, i) => {
  const walls = b.map((_, j) => 'w' + j), coins = b.reduce((s, j) => s + (j.coins || 0), 0);
  const P = room(b.map((j, k) => ({...j.o, id: 'o' + k, wall: 'w' + k})), walls, {items: {goldCoin: {name: 'Gold coin', stack: true}}, goals: [{id: 'g', done: 'false', hints: ['a', 'b', 'c']}],
    ...(coins ? {onStart: [{give: {goldCoin: coins}}]} : {}), intro: {start: 'w0', preview: 'w0'}});
  P.walkthrough = b.flatMap((j, k) => [...(k ? [{turn: 'right'}] : []), ...j.steps]);
  const f = path.join(tmp, i + '.json');
  fs.writeFileSync(f, JSON.stringify(P));
  const r = await run('tests/play.mjs', f);
  if (!r.ok) bad.push(`batch ${i} (${b.map(j => j.o.prop).join(', ')}): ${r.out.trim()}`);
};
const queue = batches.map((b, i) => () => play(b, i));
await Promise.all(Array(4).fill(0).map(async () => { for (let j; (j = queue.shift());) await j(); }));
fs.rmSync(tmp, {recursive: true, force: true});
if (bad.length) { console.log(bad.map(b => 'PROBLEM: ' + b).join('\n')); process.exit(1); }
console.log(`PASS: ${jobs.length} containers, sockets and switches operated with real clicks`);
