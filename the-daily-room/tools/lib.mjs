/* Loads the prop library: props/_base.json + every props/<category>.json.
 * Returns { palette, defs, props: {id: meta+drawing}, files: {category: [ids]}, errors } */
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
export const PROPS_DIR = path.resolve(here, '../props');

/* only = a category being worked on: it loads first, and faults in other files are skipped
 * so people editing different categories at once don't block each other. */
export function loadLibrary(dir = PROPS_DIR, only = process.env.DE_ONLY) {
  const base = JSON.parse(fs.readFileSync(path.join(dir, '_base.json'), 'utf8'));
  const lib = {palette: base.palette, defs: base.defs, props: {}, files: {}, errors: []};
  for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.json') && !f.startsWith('_')).sort((a, b) => (b === only + '.json') - (a === only + '.json') || (a < b ? -1 : 1))) {
    const fault = m => { if (!only || f === only + '.json') lib.errors.push(m); };
    let J;
    try { J = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')); }
    catch (e) { fault(`${f}: not valid JSON: ${e.message}`); continue; }
    const cat = J.category || f.replace(/\.json$/, '');
    lib.files[cat] = [];
    for (const [id, p] of Object.entries(J.props || {})) {
      if (lib.props[id]) { fault(`${f}: prop id "${id}" is already used in ${lib.props[id].category}`); continue; }
      lib.props[id] = {...p, category: cat};
      lib.files[cat].push(id);
    }
    if (J.palette) for (const [k, v] of Object.entries(J.palette)) { if (!lib.palette[k]) lib.palette[k] = v; }
    if (J.defs && J.defs.gradients) Object.assign(lib.defs.gradients, J.defs.gradients);
  }
  return lib;
}
/* the compact form embedded in pages */
export function packLibrary(lib) {
  return {palette: lib.palette, defs: lib.defs, props: lib.props};
}
