#!/usr/bin/env node
/* Check puzzle files: node tools/validate.mjs puzzles/*.json  (exit 1 on any error) */
import fs from 'node:fs';
import {createRequire} from 'node:module';
const Core = createRequire(import.meta.url)('../engine/core.js');
import {loadLibrary, packLibrary} from './lib.mjs';
const LIB = packLibrary(loadLibrary());
let bad = 0;
for (const f of process.argv.slice(2)) {
  let P; try { P = JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { console.log(`✗ ${f}: not valid JSON: ${e.message}`); bad++; continue; }
  const {errors, warnings} = Core.validate(P, LIB);
  console.log(`${errors.length ? '✗' : '✓'} ${f}: ${errors.length} errors, ${warnings.length} notes`);
  for (const e of errors) console.log('   error:', e);
  for (const w of warnings) console.log('   note: ', w);
  if (errors.length) bad++;
}
process.exit(bad ? 1 : 0);
