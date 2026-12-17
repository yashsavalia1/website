/* The Daily Room: core library.
 * Pure functions shared by the browser engine and the command-line tools:
 * the expression language, text templates, the hand-drawn shape generators
 * and the puzzle validator. No DOM, no React. */
(function (root) {
'use strict';

/* =====================================================================
 * 1. Expression language
 * ===================================================================== */
const TOK = /\s*(?:(\d+\.?\d*(?:[eE][+-]?\d+)?|\.\d+)|('(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*")|([A-Za-z_$][\w$]*)|(===|!==|==|!=|<=|>=|&&|\|\||[-+*/%<>!?:()[\],.]))/y;
const unq = s => s.slice(1, -1).replace(/\\(.)/g, (m, c) => ({ n: '\n', t: '\t' }[c] ?? c));

function tokenize(src) {
  const out = []; let i = 0;
  while (i < src.length) {
    TOK.lastIndex = i;
    const m = TOK.exec(src);
    if (!m) { if (/^\s*$/.test(src.slice(i))) break; throw new Error(`unexpected "${src.slice(i).trim()[0]}"`); }
    i = TOK.lastIndex;
    if (m[1] !== undefined) out.push({ t: 'num', v: parseFloat(m[1]) });
    else if (m[2] !== undefined) out.push({ t: 'str', v: unq(m[2]) });
    else if (m[3] !== undefined) out.push({ t: 'id', v: m[3] });
    else out.push({ t: 'op', v: m[4] });
  }
  return out;
}

const KEYWORDS = { true: true, false: false, null: null, undefined: undefined };

function parse(src) {
  const t = tokenize(src); let p = 0;
  const isOp = v => t[p] && t[p].t === 'op' && t[p].v === v;
  const eat = v => { if (!isOp(v)) throw new Error(`expected "${v}"`); p++; };
  const bin = (next, ops) => () => {
    let a = next();
    while (t[p] && t[p].t === 'op' && ops.includes(t[p].v)) { const op = t[p++].v; a = { k: 'bin', op, a, b: next() }; }
    return a;
  };
  const prim = () => {
    const x = t[p++];
    if (!x) throw new Error('unexpected end');
    if (x.t === 'num' || x.t === 'str') return { k: 'lit', v: x.v };
    if (x.t === 'id') return x.v in KEYWORDS ? { k: 'lit', v: KEYWORDS[x.v] } : { k: 'id', n: x.v };
    if (x.v === '(') { const e = tern(); eat(')'); return e; }
    if (x.v === '[') {
      const items = [];
      if (!isOp(']')) { items.push(tern()); while (isOp(',')) { p++; items.push(tern()); } }
      eat(']'); return { k: 'arr', items };
    }
    throw new Error(`unexpected "${x.v}"`);
  };
  const post = () => {
    let a = prim();
    for (;;) {
      if (isOp('[')) { p++; const i = tern(); eat(']'); a = { k: 'idx', o: a, i }; }
      else if (isOp('.')) { p++; const n = t[p++]; if (!n || n.t !== 'id') throw new Error('expected a name after "."'); a = { k: 'mem', o: a, n: n.v }; }
      else if (isOp('(') && a.k === 'id') {
        p++; const args = [];
        if (!isOp(')')) { args.push(tern()); while (isOp(',')) { p++; args.push(tern()); } }
        eat(')'); a = { k: 'call', f: a.n, args };
      } else break;
    }
    return a;
  };
  const un = () => (isOp('!') || isOp('-') || isOp('+')) ? { k: 'un', op: t[p++].v, a: un() } : post();
  const mul = bin(un, ['*', '/', '%']), add = bin(mul, ['+', '-']), rel = bin(add, ['<', '>', '<=', '>=']);
  const eq = bin(rel, ['==', '!=', '===', '!==']), and = bin(eq, ['&&']), or = bin(and, ['||']);
  function tern() {
    const c = or();
    if (isOp('?')) { p++; const a = tern(); eat(':'); const b = tern(); return { k: 'tern', c, a, b }; }
    return c;
  }
  const e = tern();
  if (p < t.length) throw new Error(`unexpected "${t[p].v}"`);
  return e;
}

function deq(a, b) {
  if (a === b) return true;
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((x, i) => deq(x, b[i]));
  if (typeof a === 'number' && typeof b === 'string' || typeof a === 'string' && typeof b === 'number') return String(a) === String(b);
  return false;
}
const pmod = (a, n) => ((a % n) + n) % n;
const BAD_PROPS = new Set(['__proto__', 'constructor', 'prototype']);

/* Built-in functions. Each receives the evaluation context first. */
const FN = {
  // inventory and progress
  has: (c, id) => c.count(id) > 0,
  count: (c, id) => c.count(id),
  seen: (c, id) => c.seen(id),
  // maths
  abs: (c, x) => Math.abs(x), min: (c, ...a) => Math.min(...a), max: (c, ...a) => Math.max(...a),
  floor: (c, x) => Math.floor(x), ceil: (c, x) => Math.ceil(x), round: (c, x, d = 0) => +Number(x).toFixed(d),
  sqrt: (c, x) => Math.sqrt(x), pow: (c, a, b) => a ** b, sign: (c, x) => Math.sign(x),
  sin: (c, x) => Math.sin(x), cos: (c, x) => Math.cos(x), tan: (c, x) => Math.tan(x), atan2: (c, y, x) => Math.atan2(y, x),
  rad: (c, d) => d * Math.PI / 180, deg: (c, r) => r * 180 / Math.PI,
  mod: (c, a, n) => pmod(a, n), clamp: (c, x, a, b) => Math.min(b, Math.max(a, x)),
  lerp: (c, a, b, t) => a + (b - a) * t,
  // lists and text
  len: (c, x) => x == null ? 0 : x.length,
  join: (c, a, s = '') => (a || []).join(s),
  split: (c, s, sep = '') => String(s).split(sep),
  str: (c, x) => String(x), num: (c, x) => Number(x),
  upper: (c, s) => String(s).toUpperCase(), lower: (c, s) => String(s).toLowerCase(),
  pad: (c, x, n, ch = '0') => String(x).padStart(n, ch),
  includes: (c, a, x) => Array.isArray(a) ? a.some(y => deq(y, x)) : String(a).includes(x),
  indexOf: (c, a, x) => Array.isArray(a) ? a.findIndex(y => deq(y, x)) : String(a).indexOf(x),
  at: (c, a, i) => a && a.length ? a[pmod(i, a.length)] : undefined,
  slice: (c, a, s, e) => a.slice(s, e), reverse: (c, a) => [...a].reverse(),
  sort: (c, a) => [...a].sort((x, y) => x < y ? -1 : x > y ? 1 : 0),
  sum: (c, a) => (a || []).reduce((s, x) => s + Number(x), 0),
  all: (c, a, v) => (a || []).every(x => v === undefined ? !!x : deq(x, v)),
  any: (c, a, v) => (a || []).some(x => v === undefined ? !!x : deq(x, v)),
  countOf: (c, a, v) => (a || []).filter(x => deq(x, v)).length,
  range: (c, n, b) => b === undefined ? [...Array(Math.max(0, n | 0)).keys()] : [...Array(Math.max(0, (b - n) | 0)).keys()].map(i => i + n),
  rotate: (c, a, k) => a.map((_, i) => a[pmod(i + k, a.length)]),
  plural: (c, n, one, many) => n == 1 ? one : many,
  choose: (c, cond, a, b) => cond ? a : b,
  // clocks: minutes -> "h:mm" on a 12-hour dial
  clock: (c, m) => { const t = pmod(Math.round(m), 720), h = Math.floor(t / 60) || 12; return h + ':' + String(t % 60).padStart(2, '0'); },
};
const CONSTS = { PI: Math.PI, TAU: Math.PI * 2 };
/* names the engine provides in every expression */
const SYSTEM_NAMES = ['selected', 'wall', 'view', 'hints', 'escaped', 'elapsed', 'touch', 'wrongs', 'PI', 'TAU'];

function compileAst(n) {
  switch (n.k) {
    case 'lit': { const v = n.v; return () => v; }
    case 'id': { const nm = n.n; return c => c.get(nm); }
    case 'arr': { const f = n.items.map(compileAst); return c => f.map(g => g(c)); }
    case 'un': {
      const a = compileAst(n.a);
      return n.op === '!' ? c => !a(c) : n.op === '-' ? c => -a(c) : c => +a(c);
    }
    case 'bin': {
      const a = compileAst(n.a), b = compileAst(n.b);
      switch (n.op) {
        case '&&': return c => a(c) && b(c);
        case '||': return c => a(c) || b(c);
        case '==': case '===': return c => deq(a(c), b(c));
        case '!=': case '!==': return c => !deq(a(c), b(c));
        case '<': return c => a(c) < b(c);
        case '>': return c => a(c) > b(c);
        case '<=': return c => a(c) <= b(c);
        case '>=': return c => a(c) >= b(c);
        case '+': return c => a(c) + b(c);
        case '-': return c => a(c) - b(c);
        case '*': return c => a(c) * b(c);
        case '/': return c => a(c) / b(c);
        case '%': return c => a(c) % b(c);
      }
      break;
    }
    case 'tern': { const t = compileAst(n.c), a = compileAst(n.a), b = compileAst(n.b); return c => t(c) ? a(c) : b(c); }
    case 'idx': { const o = compileAst(n.o), i = compileAst(n.i); return c => { const v = o(c), k = i(c); return v == null || BAD_PROPS.has(k) ? undefined : v[k]; }; }
    case 'mem': {
      const o = compileAst(n.o), nm = n.n;
      return c => { const v = o(c); return v == null || BAD_PROPS.has(nm) ? undefined : v[nm]; };
    }
    case 'call': {
      const fn = FN[n.f];
      if (!fn) throw new Error(`unknown function ${n.f}()`);
      const args = n.args.map(compileAst);
      return c => fn(c, ...args.map(g => g(c)));
    }
  }
  throw new Error('bad expression');
}

const CACHE = new Map();
function compile(src) {
  let f = CACHE.get(src);
  if (!f) {
    try { f = compileAst(parse(src)); }
    catch (e) { const err = new Error(`${e.message} in expression: ${src}`); err.expr = src; throw err; }
    CACHE.set(src, f);
  }
  return f;
}
function identifiers(src) {
  const out = new Set();
  (function walk(n) {
    if (!n) return;
    if (n.k === 'id') out.add(n.n);
    else if (n.k === 'call') { out.add(n.f + '()'); n.args.forEach(walk); }
    else for (const k of ['a', 'b', 'c', 'o', 'i']) if (n[k] && typeof n[k] === 'object') walk(n[k]);
    if (n.items) n.items.forEach(walk);
  })(parse(src));
  return out;
}

/* Text templates: "You hold {count('prism')} prisms." */
function splitTemplate(s) {
  const parts = []; let i = 0, buf = '';
  while (i < s.length) {
    const ch = s[i];
    if (ch === '{') {
      let j = i + 1, depth = 1, q = null;
      for (; j < s.length; j++) {
        const d = s[j];
        if (q) { if (d === '\\') j++; else if (d === q) q = null; }
        else if (d === "'" || d === '"') q = d;
        else if (d === '{') depth++;
        else if (d === '}' && --depth === 0) break;
      }
      if (j >= s.length) { buf += s.slice(i); break; }
      if (buf) parts.push(buf); buf = '';
      parts.push({ e: s.slice(i + 1, j) }); i = j + 1;
    } else { buf += ch; i++; }
  }
  if (buf) parts.push(buf);
  return parts;
}
const TCACHE = new Map();
function template(s) {
  let f = TCACHE.get(s);
  if (!f) {
    const parts = splitTemplate(s).map(p => typeof p === 'string' ? p : compile(p.e));
    f = parts.length === 1 && typeof parts[0] === 'string' ? () => parts[0]
      : c => parts.map(p => { if (typeof p === 'string') return p; const v = p(c); return v == null || v === false ? '' : String(v); }).join('');
    TCACHE.set(s, f);
  }
  return f;
}

/* Value conventions used by every field of a puzzle:
 *   "=expr"   an expression        (numbers, colours, lists ...)
 *   text      a template           ({expr} pieces are filled in)
 *   condition a boolean, or an expression with or without "=" */
const isExpr = v => typeof v === 'string' && v[0] === '=';
function ev(v, c) {
  if (isExpr(v)) return compile(v.slice(1))(c);
  if (Array.isArray(v)) return v.map(x => ev(x, c));
  return v;
}
function cond(v, c) {
  if (v === undefined) return true;
  if (typeof v === 'string') return !!compile(v[0] === '=' ? v.slice(1) : v)(c);
  return !!v;
}
function text(v, c) {
  if (v == null) return '';
  if (isExpr(v)) { const r = compile(v.slice(1))(c); return r == null || r === false ? '' : String(r); }
  if (typeof v === 'string') return template(v)(c);
  return String(v);
}

/* A context resolves names: local scopes first, then the caller's resolver. */
function scope(parent, locals) {
  return {
    get: n => (Object.prototype.hasOwnProperty.call(locals, n) ? locals[n] : parent.get(n)),
    count: parent.count, seen: parent.seen,
  };
}

/* =====================================================================
 * 2. Hand-drawn shapes (seeded, so a drawing is identical on every load)
 * ===================================================================== */
function rng(seed) {
  let s = seed % 2147483646; if (s <= 0) s += 2147483646;
  return () => (s = s * 16807 % 2147483647) / 2147483647;
}
function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0) % 2147483645 + 1;
}
const f1 = n => (+n).toFixed(1);
const TURN = 6.2832;

const SHAPES = {
  poly(r, pts, closed = true, a = 1.4) {
    const jt = () => (r() - .5) * 2 * a;
    return 'M' + pts.map(([x, y]) => f1(x + jt()) + ' ' + f1(y + jt())).join(' L') + (closed ? ' Z' : '');
  },
  rect(r, x, y, w, h, a = 1.4) {
    return SHAPES.poly(r, [[x, y], [x + w / 2, y], [x + w, y], [x + w, y + h / 2], [x + w, y + h], [x + w / 2, y + h], [x, y + h], [x, y + h / 2]], true, a);
  },
  ellipse(r, cx, cy, rx, ry, a = 1, n = 28) {
    return SHAPES.poly(r, Array.from({ length: n }, (_, i) => [cx + rx * Math.cos(i / n * TURN), cy + ry * Math.sin(i / n * TURN)]), true, a);
  },
  circle(r, cx, cy, rad, a = 1, n = 28) { return SHAPES.ellipse(r, cx, cy, rad, rad, a, n); },
  line(r, x1, y1, x2, y2, a = 1.4) { return SHAPES.poly(r, [[x1, y1], [(x1 + x2) / 2, (y1 + y2) / 2], [x2, y2]], false, a); },
  wave(r, x0, x1, y, a = 3, s = 24) {
    let d = `M${x0} ${y}`;
    for (let x = x0; x < x1; x += s) d += ` q${s / 4} ${-a} ${s / 2} 0 t${s / 2} 0`;
    return d;
  },
  band(r, y, a, s, yb, x0 = -20, x1 = 620) { return SHAPES.wave(r, x0, x1, y, a, s) + ` L${x1} ${yb} L${x0} ${yb} Z`; },
  gear(r, rad, teeth, a = .4) {
    const p = [], s = TURN / teeth;
    for (let i = 0; i < teeth; i++) {
      const b0 = i * s;
      for (const [b, q] of [[-.32, .8], [-.17, 1], [.17, 1], [.32, .8]]) p.push([q * rad * Math.cos(b0 + b * s), q * rad * Math.sin(b0 + b * s)]);
    }
    return SHAPES.poly(r, p, true, a);
  },
  rain(r, x0, x1, y0, y1, dx = 13, dy = 40, len = 13, slant = -3) {
    const jt = a => (r() - .5) * 2 * a; let d = '';
    for (let y = y0; y < y1; y += dy) for (let x = x0; x < x1; x += dx) d += `M${f1(x + jt(5))} ${f1(y + jt(18))} l${slant} ${len} `;
    return d;
  },
  annulus(r, cx, cy, r1, r2, a0, a1) {
    const A0 = a0 * Math.PI / 180, A1 = a1 * Math.PI / 180;
    const pt = (rr, a) => `${f1(cx + rr * Math.cos(a))} ${f1(cy + rr * Math.sin(a))}`;
    const big = Math.abs(a1 - a0) > 180 ? 1 : 0;
    return `M${pt(r2, A0)} A${r2} ${r2} 0 ${big} 1 ${pt(r2, A1)} L${pt(r1, A1)} A${r1} ${r1} 0 ${big} 0 ${pt(r1, A0)} Z`;
  },
  arc(r, cx, cy, rad, a0, a1) {
    const A0 = a0 * Math.PI / 180, A1 = a1 * Math.PI / 180, big = Math.abs(a1 - a0) > 180 ? 1 : 0;
    return `M${f1(cx + rad * Math.cos(A0))} ${f1(cy + rad * Math.sin(A0))} A${rad} ${rad} 0 ${big} 1 ${f1(cx + rad * Math.cos(A1))} ${f1(cy + rad * Math.sin(A1))}`;
  },
  star(r, cx, cy, r1, r2, points = 5, a = .6) {
    const p = [];
    for (let i = 0; i < points * 2; i++) { const rr = i % 2 ? r2 : r1, an = i / (points * 2) * TURN - Math.PI / 2; p.push([cx + rr * Math.cos(an), cy + rr * Math.sin(an)]); }
    return SHAPES.poly(r, p, true, a);
  },
  zigzag(r, x0, y0, x1, y1, teeth = 8, h = 6, a = .6) {
    const p = [], dx = (x1 - x0) / teeth, dy = (y1 - y0) / teeth, len = Math.hypot(x1 - x0, y1 - y0) || 1, nx = -(y1 - y0) / len, ny = (x1 - x0) / len;
    for (let i = 0; i <= teeth; i++) { const o = i % 2 ? h : -h; p.push([x0 + dx * i + nx * o, y0 + dy * i + ny * o]); }
    return SHAPES.poly(r, p, false, a);
  },
  crack(r, x0, y0, x1, y1, segs = 6, spread = 8) {
    const p = [[x0, y0]];
    for (let i = 1; i < segs; i++) { const t = i / segs; p.push([x0 + (x1 - x0) * t + (r() - .5) * spread * 2, y0 + (y1 - y0) * t + (r() - .5) * spread * 2]); }
    p.push([x1, y1]);
    return SHAPES.poly(r, p, false, 0);
  },
  blob(r, cx, cy, rad, wobble = .18, n = 14) {
    const p = Array.from({ length: n }, (_, i) => { const k = 1 + (r() - .5) * 2 * wobble, a = i / n * TURN; return [cx + rad * k * Math.cos(a), cy + rad * k * Math.sin(a)]; });
    return SHAPES.poly(r, p, true, 0);
  },
  spiral(r, cx, cy, r0, r1, turns = 3, steps = 60) {
    let d = '';
    for (let i = 0; i <= steps; i++) { const t = i / steps, a = t * turns * TURN, rr = r0 + (r1 - r0) * t; d += (i ? ' L' : 'M') + f1(cx + rr * Math.cos(a)) + ' ' + f1(cy + rr * Math.sin(a)); }
    return d;
  },
};
/* name -> [argument names, default jitter index] (for docs and validation) */
const SHAPE_ARGS = {
  rect: ['x', 'y', 'w', 'h', 'jitter=1.4'], circle: ['cx', 'cy', 'r', 'jitter=1', 'points=28'],
  ellipse: ['cx', 'cy', 'rx', 'ry', 'jitter=1', 'points=28'], line: ['x1', 'y1', 'x2', 'y2', 'jitter=1.4'],
  wave: ['x0', 'x1', 'y', 'amp=3', 'step=24'], band: ['y', 'amp', 'step', 'bottom', 'x0=-20', 'x1=620'],
  gear: ['r', 'teeth', 'jitter=.4'], rain: ['x0', 'x1', 'y0', 'y1', 'dx=13', 'dy=40', 'len=13', 'slant=-3'],
  annulus: ['cx', 'cy', 'r1', 'r2', 'deg0', 'deg1'], arc: ['cx', 'cy', 'r', 'deg0', 'deg1'],
  star: ['cx', 'cy', 'r1', 'r2', 'points=5', 'jitter=.6'], zigzag: ['x0', 'y0', 'x1', 'y1', 'teeth=8', 'h=6', 'jitter=.6'],
  crack: ['x0', 'y0', 'x1', 'y1', 'segments=6', 'spread=8'], blob: ['cx', 'cy', 'r', 'wobble=.18', 'points=14'],
  spiral: ['cx', 'cy', 'r0', 'r1', 'turns=3', 'steps=60'],
};
const PCACHE = new Map();
function shapePath(kind, args, seed, extra) {
  const key = kind + '|' + seed + '|' + JSON.stringify(args) + (extra ? '|' + JSON.stringify(extra) : '');
  let d = PCACHE.get(key);
  if (d === undefined) {
    const r = rng(seed);
    if (kind === 'poly') d = SHAPES.poly(r, args, !(extra && extra.open), extra && extra.j !== undefined ? extra.j : 1.4);
    else if (kind === 'gear') d = SHAPES.gear(r, ...args);
    else d = SHAPES[kind](r, ...args);
    if (PCACHE.size > 20000) PCACHE.clear();
    PCACHE.set(key, d);
  }
  return d;
}

/* =====================================================================
 * 3. Catalogues (the supported vocabulary; the validator checks against them)
 * ===================================================================== */
/* order matters: a node is the first kind whose key it has (repeat and embed also carry "g") */
const NODE_KINDS = ['repeat', 'embed', 'use', 'rect', 'circle', 'ellipse', 'poly', 'line', 'path', 'wave', 'band', 'gear', 'rain', 'annulus', 'arc', 'star', 'zigzag', 'crack', 'blob', 'spiral', 'text', 'image', 'g'];
const NODE_PROPS = new Set(['when', 'fill', 'stroke', 'sw', 'opacity', 'fo', 'so', 'dash', 'lj', 'lc', 'cls', 'pe', 'clip', 'clipPath', 'mask', 'filter', 'transform', 'at', 'scale', 'rotate', 'origin', 'cssRotate', 'cssTransform', 'style', 'seed', 'j', 'n', 'exact', 'rx', 'open', 'onClick', 'label', 'tab', 'hot', 'drag', 'hold', 'pen', 'with', 'as', 'index', 'viewBox', 'fit', 'size', 'font', 'anchor', 'weight', 'spacing', 'italic', 'lines', 'lh', 'blur', 'id', '//', 'ready', 'baseline']);
const BLOCK_TYPES = ['art', 'note', 'controls', 'row', 'dials', 'stepper', 'button', 'collect', 'text', 'keypad', 'switches', 'slider', 'rotor', 'grid'];
const EFFECT_OPS = ['guard', 'if', 'let', 'set', 'inc', 'toggle', 'setAt', 'push', 'pop', 'shift', 'reset', 'give', 'take', 'select', 'deselect', 'say', 'fb', 'wrong', 'shake', 'sfx', 'open', 'close', 'goWall', 'turn', 'delay', 'banner', 'escape', 'finish', 'stop', 'run', 'log', 'swap', 'cycle'];
const ANIMS = ['sweep', 'rain', 'flash', 'pend', 'on', 'spin', 'rev', 'fast', 'crank', 'turn', 'face', 'open', 'leaf', 'hand', 'blink', 'pulse', 'lh', 'ready', 'ember', 'bob', 'sway', 'flicker', 'float', 'drift', 'glow', 'shiver', 'wobble', 'drip', 'twinkle', 'breathe', 'lid', 'slide', 'fade', 'smooth', 'slow', 'pop', 'spinSlow', 'beat'];
const SFX = ['click', 'tick', 'step', 'wrong', 'solve', 'pick', 'glass', 'install', 'ratchet', 'beacon', 'unlock', 'creak', 'chime', 'thud', 'splash', 'paper', 'drawer', 'switch', 'beep', 'buzz', 'bell', 'gong', 'whoosh', 'sparkle', 'coins', 'pour', 'zap', 'pop', 'knock', 'slide', 'magic', 'clunk', 'none'];
const AMBIENTS = ['storm', 'rain', 'wind', 'sea', 'hum', 'night', 'drip', 'clock', 'cave', 'none'];

/* =====================================================================
 * 4. Validator
 * ===================================================================== */
/* Merge the prop library into a puzzle: library props become symbols, the library palette and
 * gradients sit under the puzzle's own, and "objects" are expanded into walls, views and logic. */
function assemble(raw, lib) {
  if (!raw || typeof raw !== 'object') return raw;
  const P = {...raw};
  const props = (lib && lib.props) || {};
  P.symbols = {...Object.fromEntries(Object.entries(props).map(([k, p]) => [k, {params: p.params || {}, g: p.g || []}])), ...(raw.symbols || {})};
  const th = raw.theme || {};
  P.theme = {...th, palette: {...((lib && lib.palette) || {}), ...(th.palette || {})}};
  const df = raw.defs || {};
  P.defs = {...df, gradients: {...((lib && lib.defs && lib.defs.gradients) || {}), ...(df.gradients || {})}};
  P.__props = props;
  return root.DEKits && root.DEKits.expand ? root.DEKits.expand(P) : (typeof KITS !== 'undefined' ? KITS.expand(P) : P);
}

function validate(raw, lib) {
  const errors = [], warnings = [];
  const err = (path, msg) => errors.push(`${path}: ${msg}`), warn = (path, msg) => warnings.push(`${path}: ${msg}`);
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { errors: ['The file is not a JSON object.'], warnings };
  let P;
  try { P = assemble(raw, lib); } catch (e) { return { errors: ['objects: ' + e.message], warnings }; }
  if (P.__kitErrors) P.__kitErrors.forEach(e => errors.push(e));
  if (P.__kitWarnings) P.__kitWarnings.forEach(e => warnings.push(e));
  const ownSymbols = new Set([...Object.keys(raw.symbols || {}), ...Object.keys(P.__genSymbols || {})]);
  for (const k of ['title', 'walls', 'views']) if (!(k in P)) err('(top)', `missing "${k}"`);
  const state = P.state || {}, consts = P.consts || {}, symbols = P.symbols || {}, views = P.views || {}, items = P.items || {}, actions = P.actions || {};
  const walls = Array.isArray(P.walls) ? P.walls : [];
  if (!walls.length) err('walls', 'needs at least one wall');
  const wallIds = new Set(walls.map(w => w.id));
  if (wallIds.size !== walls.length) err('walls', 'wall ids must be unique');
  const customSfx = Object.keys((P.sound && P.sound.custom) || {});
  const globals = new Set([...Object.keys(state), ...Object.keys(consts), ...SYSTEM_NAMES]);

  const checkExpr = (path, src, locals) => {
    try {
      for (const id of identifiers(src)) {
        if (id.endsWith('()')) continue;
        if (!globals.has(id) && !(locals && locals.has(id))) warn(path, `"${id}" is not a state variable, constant or local name`);
      }
      const used = src.match(/\b(has|count|seen)\(\s*'([^']+)'/g) || [];
      for (const u of used) {
        const [, fn, id] = u.match(/(\w+)\(\s*'([^']+)'/);
        if (fn === 'seen' ? !views[id] : !items[id]) warn(path, `${fn}('${id}') names no ${fn === 'seen' ? 'view' : 'item'}`);
      }
    } catch (e) { err(path, e.message); }
  };
  const checkVal = (path, v, locals) => { if (isExpr(v)) checkExpr(path, v.slice(1), locals); else if (Array.isArray(v)) v.forEach((x, i) => checkVal(`${path}[${i}]`, x, locals)); };
  const checkCond = (path, v, locals) => { if (typeof v === 'string') checkExpr(path, v[0] === '=' ? v.slice(1) : v, locals); };
  const checkText = (path, v, locals) => {
    if (typeof v !== 'string') return;
    if (isExpr(v)) return checkExpr(path, v.slice(1), locals);
    for (const p of splitTemplate(v)) if (typeof p !== 'string') checkExpr(path, p.e, locals);
  };
  const checkVar = (path, name) => { if (!(name in state)) err(path, `"${name}" is not declared in "state"`); };
  const checkItem = (path, id) => { if (!isExpr(id) && !items[id]) err(path, `item "${id}" is not declared in "items"`); };

  const checkEffects = (path, list, locals) => {
    if (list === undefined) return;
    if (typeof list === 'string') { if (!actions[list]) err(path, `no action named "${list}"`); return; }
    if (!Array.isArray(list)) { err(path, 'must be a list of effects or the name of an action'); return; }
    locals = new Set(locals || []);
    list.forEach((e, i) => {
      const p = `${path}[${i}]`;
      if (!e || typeof e !== 'object') return err(p, 'each effect is an object');
      const op = EFFECT_OPS.find(k => k in e);
      if (!op) return err(p, `unknown effect (keys: ${Object.keys(e).join(', ')})`);
      const v = e[op];
      switch (op) {
        case 'guard': checkCond(p, v, locals); break;
        case 'if': checkCond(p, v, locals); checkEffects(p + '.then', e.then, locals); checkEffects(p + '.else', e.else, locals); break;
        case 'let': for (const [k, x] of Object.entries(v)) { checkVal(`${p}.let.${k}`, x, locals); locals.add(k); } break;
        case 'set': case 'inc': for (const [k, x] of Object.entries(v)) { checkVar(p, k); checkVal(`${p}.${op}.${k}`, x, locals); } break;
        case 'toggle': case 'reset': case 'pop': case 'shift': [].concat(v).forEach(n => checkVar(p, n)); break;
        case 'setAt': case 'push': case 'swap': case 'cycle': checkVar(p, v.var); for (const k of ['index', 'value', 'a', 'b', 'by', 'mod']) if (k in v) checkVal(`${p}.${k}`, v[k], locals); break;
        case 'give': case 'take':
          if (typeof v === 'string') checkItem(p, v);
          else if (Array.isArray(v)) v.forEach(x => checkItem(p, x));
          else for (const [k, x] of Object.entries(v)) { checkItem(p, k); checkVal(p, x, locals); }
          break;
        case 'select': checkItem(p, v); break;
        case 'say': case 'wrong': case 'banner': checkText(p, v, locals); break;
        case 'fb': checkText(p, typeof v === 'object' ? v.text : v, locals); break;
        case 'sfx': if (!SFX.includes(v) && !customSfx.includes(v)) err(p, `unknown sound "${v}"`); break;
        case 'open': if (!views[v]) err(p, `no view named "${v}"`); break;
        case 'goWall': if (!wallIds.has(v)) err(p, `no wall named "${v}"`); break;
        case 'delay': if (typeof v !== 'number') err(p, 'delay is a number of milliseconds'); checkEffects(p + '.then', e.then, locals); break;
        case 'escape': if (v && typeof v === 'object') { if (v.wall && !wallIds.has(v.wall)) err(p, `no wall named "${v.wall}"`); if (v.set) for (const k of Object.keys(v.set)) checkVar(p, k); } break;
        case 'run': if (!actions[v]) err(p, `no action named "${v}"`); break;
        case 'log': checkVal(p, '=' + v, locals); break;
      }
    });
  };

  const usedSymbols = new Set();
  const checkNodes = (path, nodes, locals, ctx) => {
    if (nodes === undefined) return;
    if (!Array.isArray(nodes)) nodes = [nodes];
    nodes.forEach((n, i) => checkNode(`${path}[${i}]`, n, locals, ctx));
  };
  function checkNode(path, n, locals, ctx) {
    if (!n || typeof n !== 'object') return err(path, 'a drawing node is an object');
    const kind = NODE_KINDS.find(k => k in n);
    if (!kind) return err(path, `unknown drawing node (keys: ${Object.keys(n).join(', ')})`);
    for (const k of Object.keys(n)) if (k !== kind && !NODE_PROPS.has(k) && !((kind === 'repeat' || kind === 'embed') && k === 'g')) warn(path, `unknown property "${k}"`);
    if ('when' in n) checkCond(path + '.when', n.when, locals);
    for (const k of ['fill', 'stroke', 'sw', 'opacity', 'fo', 'so', 'cls', 'rotate', 'scale', 'cssRotate', 'at', 'tab', 'transform']) if (k in n) { if (k === 'cls' || k === 'transform') checkText(`${path}.${k}`, n[k], locals); else checkVal(`${path}.${k}`, n[k], locals); }
    const nums = x => Array.isArray(x) ? x.forEach(nums) : typeof x === 'string' && !isExpr(x) && err(path, `"${x}" should be a number or an expression starting with "="`);
    for (const k of [SHAPES[kind] ? kind : null, kind === 'embed' ? 'embed' : null, 'at', 'origin']) if (k && Array.isArray(n[k])) nums(n[k]);
    if (n.cls && typeof n.cls === 'string' && !isExpr(n.cls) && !n.cls.includes('{')) for (const c of n.cls.split(/\s+/)) if (c && !ANIMS.includes(c) && c !== 'sock' && c !== 'hot') warn(path, `unknown animation class "${c}"`);
    if (n.onClick) checkEffects(path + '.onClick', n.onClick, locals);
    if (n.label) checkText(path + '.label', n.label, locals);
    if (n.hot) {
      if (!Array.isArray(n.hot.box) || n.hot.box.length !== 4) err(path + '.hot', 'needs box: [x, y, width, height]');
      if (!n.hot.label) err(path + '.hot', 'needs a label');
      if (n.hot.open && !views[n.hot.open]) err(path + '.hot', `no view named "${n.hot.open}"`);
      if (!n.hot.open && !n.hot.onClick) err(path + '.hot', 'needs "open" (a view) or "onClick"');
      if (n.hot.onClick) checkEffects(path + '.hot.onClick', n.hot.onClick, locals);
    }
    if (n.drag) { checkVar(path + '.drag', n.drag.var); if (!['rotate', 'slide'].includes(n.drag.mode)) err(path + '.drag', 'mode must be "rotate" or "slide"'); checkEffects(path + '.drag.onChange', n.drag.onChange, locals); checkEffects(path + '.drag.onRelease', n.drag.onRelease, locals); }
    if (n.hold) { checkEffects(path + '.hold.onComplete', n.hold.onComplete, locals); if (n.hold.var) checkVar(path + '.hold', n.hold.var); }
    const v = n[kind];
    switch (kind) {
      case 'g': checkNodes(path + '.g', v, locals, ctx); break;
      case 'repeat': {
        checkVal(path + '.repeat', v, locals);
        const l = new Set(locals); l.add(n.as || 'it'); l.add(n.index || 'i');
        checkNodes(path + '.g', n.g, l, ctx); break;
      }
      case 'embed': if (!Array.isArray(v) || v.length !== 4) err(path, 'embed is [x, y, width, height]'); checkNodes(path + '.g', n.g, locals, ctx); break;
      case 'use': {
        if (isExpr(v)) { checkVal(path, v, locals); break; }
        usedSymbols.add(v);
        const sym = symbols[v];
        if (!sym) { err(path, `no symbol named "${v}"`); break; }
        if (n.with) for (const [k, x] of Object.entries(n.with)) { if (!sym.params || !(k in sym.params)) warn(path, `symbol "${v}" has no parameter "${k}"`); checkVal(`${path}.with.${k}`, x, locals); }
        break;
      }
      case 'text': checkText(path, v, locals); break;
      case 'path': if (typeof v !== 'string') err(path, 'path is an SVG path string'); else if (isExpr(v)) checkVal(path, v, locals); break;
      case 'image': if (typeof v !== 'string' || !/^data:image\//.test(v)) err(path, 'image must be a data:image URI (nothing loads from the internet)'); break;
      case 'poly': if (!Array.isArray(v) && !isExpr(v)) err(path, 'poly is a list of [x, y] points'); else checkVal(path, v, locals); break;
      default: {
        if (!Array.isArray(v) && !isExpr(v)) err(path, `${kind} is a list: [${(SHAPE_ARGS[kind] || []).join(', ')}]`);
        else checkVal(path, v, locals);
      }
    }
  }

  // symbols (the puzzle's own; library props are checked by tools/props.mjs)
  for (const [name, s] of Object.entries(symbols)) {
    if (!ownSymbols.has(name)) continue;
    const body = Array.isArray(s) ? s : s.g;
    const params = new Set(Object.keys((s && s.params) || {}));
    checkNodes(`symbols.${name}`, body, params, 'symbol');
  }
  // room + walls
  const room = P.room || {};
  checkNodes('room.background', room.background, null, 'wall');
  walls.forEach((w, i) => {
    if (!w.id) err(`walls[${i}]`, 'needs an id');
    if (!w.name) warn(`walls[${i}]`, 'has no name');
    checkNodes(`walls[${i}](${w.id}).g`, w.g, null, 'wall');
    checkEffects(`walls[${i}].onEnter`, w.onEnter);
  });
  // views
  const checkBlocks = (path, blocks) => {
    if (!blocks) return;
    blocks.forEach((b, i) => {
      const p = `${path}[${i}]`;
      if (!b || !BLOCK_TYPES.includes(b.type)) return err(p, `unknown block type "${b && b.type}" (one of ${BLOCK_TYPES.join(', ')})`);
      if ('when' in b) checkCond(p + '.when', b.when);
      for (const k of ['onClick', 'onSubmit', 'onChange', 'onRelease', 'onPress', 'onSolve']) if (b[k]) checkEffects(`${p}.${k}`, b[k]);
      if (b.var) checkVar(p, b.var);
      if (b.disabled !== undefined) checkCond(p + '.disabled', b.disabled);
      for (const k of ['label', 'text', 'title']) if (typeof b[k] === 'string') checkText(`${p}.${k}`, b[k]);
      switch (b.type) {
        case 'art': if (!b.viewBox) err(p, 'art needs a viewBox'); checkNodes(p + '.g', b.g, null, 'view'); break;
        case 'controls': case 'row': checkBlocks(p + '.children', b.children); break;
        case 'dials': if (b.symbol) checkNodes(p + '.symbol', b.symbol, new Set(['v', 'i']), 'view'); break;
        case 'grid': if (b.cell) checkNodes(p + '.cell', b.cell, new Set(['v', 'i', 'r', 'c', 'picked']), 'view'); break;
        case 'keypad': (b.keys || []).forEach((k, j) => { if (k && k.symbol) checkNodes(`${p}.keys[${j}].symbol`, k.symbol, new Set(['v', 'i']), 'view'); }); break;
        case 'rotor': if (b.face) checkNodes(p + '.face', b.face, new Set(['v']), 'view'); if (b.dial) checkNodes(p + '.dial', b.dial, new Set(['v']), 'view'); break;
        case 'stepper': (b.rows || []).forEach((r, j) => checkVar(`${p}.rows[${j}]`, r.var)); break;
        case 'note': if (b.sketch) checkNodes(p + '.sketch', b.sketch.g || b.sketch, null, 'view'); break;
      }
    });
  };
  for (const [id, v] of Object.entries(views)) {
    if (!v.title) warn(`views.${id}`, 'has no title');
    checkText(`views.${id}.caption`, v.caption);
    checkBlocks(`views.${id}.body`, v.body);
    checkEffects(`views.${id}.onOpen`, v.onOpen);
    checkEffects(`views.${id}.onClose`, v.onClose);
  }
  for (const [id, a] of Object.entries(actions)) checkEffects(`actions.${id}`, a);
  for (const [id, it] of Object.entries(items)) {
    if (!it.name) err(`items.${id}`, 'needs a name');
    if (!it.icon) warn(`items.${id}`, 'has no icon');
    else checkNodes(`items.${id}.icon.g`, it.icon.g, null, 'icon');
    (it.combine || []).forEach((cb, j) => { checkItem(`items.${id}.combine[${j}]`, cb.with); checkEffects(`items.${id}.combine[${j}].run`, cb.run); });
    if (it.view && !views[it.view]) err(`items.${id}.view`, `no view named "${it.view}"`);
  }
  (P.goals || []).forEach((g, i) => {
    if (!g.id) err(`goals[${i}]`, 'needs an id');
    checkCond(`goals[${i}].done`, g.done);
    if (!Array.isArray(g.hints) || !g.hints.length) err(`goals[${i}]`, 'needs a list of hints');
    else if (g.hints.length !== 3) warn(`goals[${i}]`, `has ${g.hints.length} hints; the house style is 3`);
  });
  if (!(P.goals || []).length) warn('goals', 'no goals, so the hint button has nothing to offer');
  (P.rules || []).forEach((r, i) => { checkCond(`rules[${i}].when`, r.when); checkEffects(`rules[${i}].do`, r.do); });
  checkEffects('onStart', P.onStart);
  if (P.results) { checkText('results.note', P.results.note); checkText('results.share', P.results.share); if (P.results.background) checkNodes('results.background.g', P.results.background.g, null, 'wall'); }
  if (P.intro && P.intro.preview && !wallIds.has(P.intro.preview)) err('intro.preview', `no wall named "${P.intro.preview}"`);
  // reachability: views no hotspot opens
  const opened = new Set();
  JSON.stringify(P, (k, v) => { if ((k === 'open') && typeof v === 'string') opened.add(v); return v; });
  for (const it of Object.values(P.items || {})) if (it && it.view) opened.add(it.view);
  for (const id of Object.keys(views)) if (!opened.has(id)) warn(`views.${id}`, 'nothing opens this view');
  for (const name of Object.keys(raw.symbols || {})) if (!usedSymbols.has(name)) warn(`symbols.${name}`, 'is never used');
  // an escape must exist
  if (!JSON.stringify(P).includes('"escape"')) warn('(top)', 'no effect ever runs "escape", so the room cannot be won');
  return { errors, warnings };
}

const KITS = (typeof module === 'object' && module.exports) ? (() => { try { return require('./kits.js'); } catch (e) { return undefined; } })() : root.DEKits;
const api = { assemble, parse, compile, identifiers, template, splitTemplate, ev, cond, text, scope, deq, pmod, isExpr,
  rng, hash, SHAPES, SHAPE_ARGS, shapePath, f1, FN, CONSTS, SYSTEM_NAMES,
  NODE_KINDS, NODE_PROPS, BLOCK_TYPES, EFFECT_OPS, ANIMS, SFX, AMBIENTS, validate };
if (typeof module === 'object' && module.exports) module.exports = api;
else root.DECore = api;
})(typeof self !== 'undefined' ? self : this);
