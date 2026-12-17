#!/usr/bin/env node
/* Play everything on this computer, drafts included: node tools/local.mjs [port]
 * Reload the page to pick up edits. Nothing here is published. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {buildSite} from './site.mjs';
import {serve} from '../tests/serve.mjs';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), out = fs.mkdtempSync(path.join(os.tmpdir(), 'daily-room-local-'));
const build = () => { try { console.log('days:', buildSite(path.join(out, 'the-daily-room'), {drafts: true}).map(d => d.n).join(' ')); } catch (e) { console.error(e.message); } };
build();
let t; for (const d of ['days', 'drafts', 'engine', 'props']) if (fs.existsSync(path.join(root, d))) fs.watch(path.join(root, d), () => { clearTimeout(t); t = setTimeout(build, 200); });
console.log('play at ' + (await serve(out, +(process.argv[2] || 4173))).url + 'the-daily-room/');
