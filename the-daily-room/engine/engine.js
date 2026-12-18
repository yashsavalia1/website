/* The Daily Room: renders and runs any puzzle file that follows SPEC.md. */
{
const {useState, useEffect, useLayoutEffect, useRef, Fragment} = React;
const h = React.createElement;
const K = DECore;
const kd = fn => e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fn(); } };
const fmt = ms => { const t = Math.max(0, Math.floor(ms / 1000)); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); };
const clone = x => x === undefined ? x : JSON.parse(JSON.stringify(x));
const narrow = () => matchMedia('(max-width:600px) and (orientation:portrait)').matches;

/* ---------------------------------------------------------------- sound */
const SND = {c: null, m: null, muted: false, amb: null, ambKey: ''};
function au() {
  try {
    if (!SND.c) { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null; SND.c = new AC(); SND.m = SND.c.createGain(); SND.m.gain.value = SND.muted ? 0 : .8; SND.m.connect(SND.c.destination); }
    if (SND.c.state === 'suspended') SND.c.resume();
    return SND.c;
  } catch (e) { return null; }
}
function noise(c, sec) { const b = c.createBuffer(1, c.sampleRate * sec | 0, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; }
function tone(freq, dur, {type = 'sine', vol = .15, at = 0, to} = {}) {
  const c = au(); if (!c) return;
  try { const t = c.currentTime + at, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(freq, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + dur); o.connect(g).connect(SND.m); o.start(t); o.stop(t + dur + .05); } catch (e) {}
}
function tick(at = 0, fq = 2400, vol = .08, len = .05) {
  const c = au(); if (!c) return;
  try { const t = c.currentTime + at, s = c.createBufferSource(); s.buffer = noise(c, len + .02); const hp = c.createBiquadFilter(); hp.type = 'bandpass'; hp.frequency.value = fq; hp.Q.value = 3; const g = c.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + len); s.connect(hp).connect(g).connect(SND.m); s.start(t); } catch (e) {}
}
const SFX = {
  click: () => tick(0, 1800, .06),
  tick: () => tick(0, 3200, .08),
  step: () => { tick(0, 420, .07, .12); tick(.16, 380, .06, .12); },
  wrong: () => { tick(0, 600, .14); tick(.08, 480, .14); tone(70, .25, {type: 'triangle', vol: .14}); },
  solve: () => { [0, .12, .24].forEach(a => tick(a, 2600, .12)); tone(98, .4, {type: 'triangle', vol: .2, at: .3}); tone(659, 1.6, {vol: .08, at: .6}); tone(988, 1.8, {vol: .05, at: .75}); },
  pick: () => { tone(784, .25, {vol: .08}); tone(1175, .45, {vol: .07, at: .09}); },
  glass: () => { tone(1568, .6, {vol: .05}); tone(2093, .8, {vol: .04, at: .05}); },
  install: () => { tick(0, 900, .18); tone(85, .3, {type: 'triangle', vol: .22}); },
  ratchet: () => { for (let i = 0; i < 12; i++) tick(i * .17, 1300, .12); },
  beacon: () => { tone(55, 2.6, {type: 'sawtooth', vol: .05, to: 110}); tone(220, 3, {vol: .06, at: .5, to: 330}); tone(440, 2.5, {vol: .045, at: 1.3}); },
  unlock: () => { [0, .15, .3].forEach(a => tick(a, 1500, .16)); tone(70, .5, {type: 'triangle', vol: .26, at: .45}); tone(523, 1.3, {vol: .06, at: .7}); },
  creak: () => { tone(140, .5, {type: 'triangle', vol: .1, to: 90}); tick(.4, 700, .12); },
  chime: () => { tone(1319, .8, {vol: .06}); tone(1760, 1, {vol: .04, at: .12}); },
  thud: () => { tone(60, .35, {type: 'triangle', vol: .25, to: 40}); tick(0, 300, .12, .1); },
  splash: () => { tick(0, 900, .14, .3); tick(.06, 600, .1, .45); },
  paper: () => { tick(0, 5000, .05, .15); tick(.12, 4200, .04, .12); },
  drawer: () => { tick(0, 500, .1, .25); tone(110, .3, {type: 'triangle', vol: .08, to: 80}); },
  switch: () => { tick(0, 2200, .12, .03); tick(.05, 1200, .08, .03); },
  beep: () => tone(880, .15, {type: 'square', vol: .04}),
  buzz: () => tone(110, .4, {type: 'sawtooth', vol: .06}),
  bell: () => { tone(1046, 1.8, {vol: .08}); tone(2093, 1.2, {vol: .03}); },
  gong: () => { tone(98, 3, {vol: .12}); tone(147, 2.5, {vol: .06, at: .02}); },
  whoosh: () => tick(0, 700, .1, .5),
  sparkle: () => [0, .07, .14, .21].forEach((a, i) => tone(1568 * (1 + i * .25), .4, {vol: .03, at: a})),
  coins: () => [0, .06, .13, .2].forEach(a => tick(a, 4200, .07, .06)),
  pour: () => tick(0, 1500, .05, 1),
  zap: () => tone(1200, .25, {type: 'sawtooth', vol: .05, to: 200}),
  pop: () => tone(600, .12, {vol: .1, to: 1200}),
  knock: () => { tick(0, 260, .2, .08); tick(.22, 260, .18, .08); },
  slide: () => tick(0, 700, .08, .4),
  magic: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, .7, {vol: .05, at: i * .09})),
  clunk: () => { tick(0, 400, .2, .08); tone(80, .2, {type: 'triangle', vol: .2}); },
  none: () => {},
};
/* custom sounds in a puzzle: [{tone:{f,dur,type,vol,at,to}}, {tick:{at,f,vol,len}}] */
function playCustom(steps) {
  for (const s of steps || []) {
    if (s.tone) tone(s.tone.f, s.tone.dur || .3, s.tone);
    if (s.tick) tick(s.tick.at || 0, s.tick.f || 2400, s.tick.vol ?? .08, s.tick.len || .05);
  }
}
const AMBIENT = {
  storm: [{noise: 'lowpass', freq: 650, gain: .045}, {noise: 'bandpass', freq: 380, q: 1.4, gain: .03, lfoFreq: [.08, 200], lfoGain: [.05, .022]}],
  rain: [{noise: 'lowpass', freq: 900, gain: .04}, {noise: 'highpass', freq: 3000, gain: .008}],
  wind: [{noise: 'bandpass', freq: 380, q: 1.4, gain: .035, lfoFreq: [.08, 200], lfoGain: [.05, .025]}],
  sea: [{noise: 'lowpass', freq: 420, gain: .05, lfoGain: [.1, .04]}],
  hum: [{tone: 55, gain: .03}, {tone: 110, gain: .01}],
  night: [{tone: 4200, gain: .003, lfoGain: [6, .003]}, {noise: 'lowpass', freq: 300, gain: .01}],
  drip: [{noise: 'lowpass', freq: 250, gain: .015}, {every: 1.7, tick: [1800, .05, .04]}],
  clock: [{every: 1, tick: [3200, .03, .03]}],
  cave: [{noise: 'lowpass', freq: 200, gain: .04}, {every: 2.3, tick: [1500, .05, .05]}],
  none: [],
};
function stopAmb() { const a = SND.amb; if (!a) return; a.nodes.forEach(n => { try { n.stop(); } catch (e) {} }); a.timers.forEach(clearInterval); SND.amb = null; SND.ambKey = ''; }
function startAmb(spec) {
  const layers = typeof spec === 'string' ? AMBIENT[spec] || [] : Array.isArray(spec) ? spec : [];
  const key = JSON.stringify(layers);
  if (SND.amb && SND.ambKey === key) return;
  stopAmb();
  const c = au(); if (!c) return;
  const amb = {nodes: [], timers: []};
  try {
    for (const L of layers) {
      if (L.every) { const [fq, vol, len] = L.tick || [2400, .05, .05]; amb.timers.push(setInterval(() => tick(0, fq * (0.85 + Math.random() * .3), vol, len), L.every * 1000)); continue; }
      let src, g = c.createGain(); g.gain.value = L.gain ?? .03;
      if (L.noise) {
        src = c.createBufferSource(); src.buffer = noise(c, 3); src.loop = true;
        const f = c.createBiquadFilter(); f.type = L.noise; f.frequency.value = L.freq || 600; if (L.q) f.Q.value = L.q;
        src.connect(f).connect(g).connect(SND.m);
        if (L.lfoFreq) { const o = c.createOscillator(); o.frequency.value = L.lfoFreq[0]; const d = c.createGain(); d.gain.value = L.lfoFreq[1]; o.connect(d).connect(f.frequency); o.start(); amb.nodes.push(o); }
      } else if (L.tone) {
        src = c.createOscillator(); src.type = L.type || 'sine'; src.frequency.value = L.tone; src.connect(g).connect(SND.m);
      } else continue;
      if (L.lfoGain) { const o = c.createOscillator(); o.frequency.value = L.lfoGain[0]; const d = c.createGain(); d.gain.value = L.lfoGain[1]; o.connect(d).connect(g.gain); o.start(); amb.nodes.push(o); }
      src.start(); amb.nodes.push(src);
    }
  } catch (e) {}
  SND.amb = amb; SND.ambKey = key;
}

/* ---------------------------------------------------------------- puzzle preparation */
const DEFAULT_TEXT = {
  brand: 'THE DAILY ROOM', challenge: 'Daily challenge #{num}', enter: 'ENTER THE ROOM',
  back: '← Back to room', restart: 'Restart', restartQ: 'Restart?', yes: 'Yes', no: 'No',
  hint: 'Hint', hintCount: ' · {hints} used', hintsTitle: 'Hints for where you are',
  hintsNone: 'Stuck? Reveal a hint. Each one is counted in your result.', reveal: 'Reveal hint {n} of {total}',
  hintsDone: "That's every hint for this step.", close: 'Close',
  selected: '{name} selected. Use it on something.', deselected: '{name} put away. Nothing selected.', selectedView: '{name} selected. Inspect, or use on something.', escaped: 'YOU ESCAPED!', collect: 'COLLECT', inspect: 'Inspect',
  share: 'SHARE', shareResult: 'Share your result', replay: 'Play again', past: 'Past rooms', latest: 'Latest room', copied: 'Copied. Paste it anywhere.', copyBlocked: 'Your browser blocked copying. Select the text above instead.',
  solved: 'You escaped this room in {time} with {hints} {plural(hints,\'hint\',\'hints\')}.',
  time: 'Time', hintsUsed: 'Hints used', steps: 'One square per step: green without hints, yellow with some, red with all three.',
  turnLeft: 'Turn left', turnRight: 'Turn right', soundOn: 'Turn sound on', soundOff: 'Turn sound off',
  startDesktop: 'Use the arrows to turn between the walls. Click anything that catches your eye.',
  startTouch: 'Swipe to look around, and use the arrows to turn. Tap anything that catches your eye.',
  inventory: 'Inventory', timer: 'Elapsed time', hints: 'Hints',
};
const DEFAULT_PALETTE = {ink: '#2b2726', lamp: '#ffd86b', hole: '#231c19'};
const SITE = JSON.parse(document.getElementById('site').textContent), DAYS = SITE.days; // days: newest first
let LIB = null;
const getJSON = async url => { const r = await fetch(url); if (!r.ok) throw new Error(`${url}: ${r.status}`); return r.json(); };
const loadLib = async () => { LIB = LIB || await getJSON(SITE.props); };
const niceDate = d => d ? new Date(d + 'T12:00').toLocaleDateString(undefined, {day: 'numeric', month: 'long', year: 'numeric'}) : '';

/* what this browser remembers: the first result for each day, and whether sound is off */
const STORE = 'the-daily-room';
const memory = () => { try { return {solved: {}, muted: false, ...JSON.parse(localStorage.getItem(STORE))}; } catch (e) { return {solved: {}, muted: false}; } };
const remember = fn => { try { const m = memory(); fn(m); localStorage.setItem(STORE, JSON.stringify(m)); } catch (e) {} };
function prepare(raw) {
  const P = clone(K.assemble(raw, LIB));
  P.number = P.number ?? 1;
  P.num = String(P.number);
  P.palette = {...DEFAULT_PALETTE, ...(P.theme && P.theme.palette)};
  P.consts = P.consts || {};
  P.state = P.state || {};
  P.actions = P.actions || {};
  P.items = P.items || {};
  P.goals = P.goals || [];
  P.rules = P.rules || [];
  P.views = P.views || {};
  P.symbols = Object.fromEntries(Object.entries(P.symbols || {}).map(([k, s]) => [k, Array.isArray(s) ? {params: {}, g: s} : {params: s.params || {}, g: s.g || []}]));
  P.room = {size: [1000, 620], label: 'The room', background: [], ...(P.room || {})};
  P.ui = P.ui || {};
  P.text = {...DEFAULT_TEXT, ...(P.ui.text || {})};
  P.intro = P.intro || {};
  P.story = P.story || {};
  P.results = {badges: [{maxHints: 0, label: 'PERFECT ESCAPE'}, {maxHints: 2, label: 'CLEVER ESCAPE'}, {label: 'ESCAPE ARTIST'}],
    share: '{brand} #{num}\n{title}\n{squares}\n⏱ {time} · 💡 {hints} {plural(hints,\'hint\',\'hints\')}\n{url}', ...(P.results || {})};
  P.sound = {ambient: 'none', ...(P.sound || {})};
  P.wallIndex = Object.fromEntries(P.walls.map((w, i) => [w.id, i]));
  return P;
}
const UI_VARS = {bg: '--bg', text: '--text', accent: '--accent', accentHi: '--accent-hi', accentLo: '--accent-lo', muted: '--muted', line: '--line', dark: '--dark',
  panel: '--panel', panelHi: '--panel-hi', overlay: '--overlay', good: '--good', badge: '--badge', badgeText: '--badge-text', banner: '--banner', glow: '--glow',
  nav: '--nav', navHi: '--nav-hi', dot: '--dot', slotLine: '--slot-line', slotSel: '--slot-sel', selRing: '--sel-ring',
  metal: '--metal', metalMid: '--metal-mid', metalLo: '--metal-lo', metalBtn: '--metal-btn', metalBtnHi: '--metal-btn-hi', dial: '--dial', tile: '--tile',
  paper: '--paper', paperLine: '--paper-line', paperEdge: '--paper-edge', paper2: '--paper2', paperInk: '--paper-ink', paperMuted: '--paper-muted', pin: '--pin',
  frame: '--frame', preview: '--preview', lamp: '--lamp'};
const FONT_VARS = {display: '--f-display', body: '--f-body', hand: '--f-hand', serif: '--f-serif'};
function applyTheme(P) {
  const st = document.documentElement.style, th = P.theme || {};
  for (const v of [...Object.values(UI_VARS), ...Object.values(FONT_VARS)]) st.removeProperty(v);
  for (const [k, v] of Object.entries(th.ui || {})) if (UI_VARS[k]) st.setProperty(UI_VARS[k], v);
  for (const [k, v] of Object.entries(th.fonts || {})) if (FONT_VARS[k]) st.setProperty(FONT_VARS[k], v);
  let link = document.getElementById('de-fonts');
  if (th.googleFonts) {
    if (!link) { link = document.createElement('link'); link.id = 'de-fonts'; link.rel = 'stylesheet'; document.head.appendChild(link); }
    const href = 'https://fonts.googleapis.com/css2?' + th.googleFonts + (th.googleFonts.includes('display=') ? '' : '&display=swap');
    if (link.href !== href) link.href = href;
  }
}
function fontStack(f) {
  return {display: 'var(--f-display)', body: 'var(--f-body)', hand: 'var(--f-hand)', serif: 'var(--f-serif)', mono: 'ui-monospace,Menlo,monospace', sans: 'system-ui,sans-serif'}[f] || f || 'var(--f-serif)';
}

/* ---------------------------------------------------------------- runtime state */
function fresh(P) {
  return {screen: 'intro', wall: 0, view: null, fb: '', fbOk: false, shake: 0, sel: null, msg: '', inv: {}, hintSteps: {}, hints: 0,
    startedAt: 0, endedAt: 0, banner: '', escaped: false, muted: memory().muted, seen: {}, v: clone(P.state), rf: {}, rd: {}, pick: {}, wrongs: 0};
}
const cloneS = s => ({...s, v: {...s.v}, inv: {...s.inv}, seen: {...s.seen}, hintSteps: {...s.hintSteps}, rf: {...s.rf}, rd: {...s.rd}, pick: {...s.pick}});
const validSel = s => s.sel && s.inv[s.sel] > 0 ? s.sel : null;

function makeRuntime(P, get, set) {
  const rt = {P, timers: new Set(), hooks: {}};
  const resolve = (s, n) => {
    if (Object.prototype.hasOwnProperty.call(s.v, n)) return s.v[n];
    if (Object.prototype.hasOwnProperty.call(P.consts, n)) return P.consts[n];
    switch (n) {
      case 'selected': return validSel(s) || '';
      case 'wall': return P.walls[s.wall] && P.walls[s.wall].id;
      case 'view': return s.view || '';
      case 'hints': return s.hints;
      case 'escaped': return s.escaped;
      case 'wrongs': return s.wrongs;
      case 'elapsed': return s.startedAt ? Math.floor(((s.endedAt || Date.now()) - s.startedAt) / 1000) : 0;
      case 'touch': return narrow();
    }
    return K.CONSTS[n];
  };
  rt.ctx = (s, locals) => {
    const base = {get: n => resolve(s, n), count: id => s.inv[id] || 0, seen: id => !!s.seen[id]};
    return locals && Object.keys(locals).length ? K.scope(base, locals) : base;
  };
  rt.sfx = name => { const c = P.sound.custom && P.sound.custom[name]; if (c) playCustom(c); else (SFX[name] || SFX.click)(); };
  rt.commit = s => { applyRules(rt, s); set(s); };
  rt.act = (list, locals) => { if (!list) return; const s = cloneS(get()); exec(rt, list, s, {...(locals || {})}); rt.commit(s); };
  rt.update = fn => { const s = cloneS(get()); fn(s); rt.commit(s); };
  rt.later = (ms, fn) => { const id = setTimeout(() => { rt.timers.delete(id); fn(); }, ms); rt.timers.add(id); };
  rt.clear = () => { rt.timers.forEach(clearTimeout); rt.timers.clear(); };
  rt.openView = (s, id) => {
    s.view = id; s.fb = ''; s.fbOk = false; s.shake = 0; s.seen[id] = true;
    const v = P.views[id]; if (v && v.onOpen) exec(rt, v.onOpen, s, {});
  };
  rt.closeView = s => {
    const v = P.views[s.view]; s.view = null; s.fb = ''; s.fbOk = false;
    if (v && v.onClose) exec(rt, v.onClose, s, {});
  };
  rt.enterWall = (s, i) => { s.wall = i; const w = P.walls[i]; if (w && w.onEnter) exec(rt, w.onEnter, s, {}); };
  return rt;
}

const STOP = 1;
const OPS = K.EFFECT_OPS;
function exec(rt, list, s, loc) {
  const P = rt.P;
  if (typeof list === 'string') list = P.actions[list];
  if (!Array.isArray(list)) return 0;
  const c = rt.ctx(s, loc);
  const C = () => rt.ctx(s, loc);
  for (const e of list) {
    const op = OPS.find(k => k in e);
    switch (op) {
      case 'guard': if (!K.cond(e.guard, C())) return STOP; break;
      case 'if': { const br = K.cond(e.if, C()) ? e.then : e.else; if (br && exec(rt, br, s, {...loc}) === STOP) return STOP; break; }
      case 'let': for (const [k, v] of Object.entries(e.let)) loc[k] = K.ev(v, C()); break;
      case 'set': { const cc = C(), vals = Object.entries(e.set).map(([k, v]) => [k, clone(K.ev(v, cc))]); for (const [k, v] of vals) s.v[k] = v; break; }
      case 'inc': for (const [k, v] of Object.entries(e.inc)) s.v[k] = (+s.v[k] || 0) + (+K.ev(v, C())); break;
      case 'toggle': for (const k of [].concat(e.toggle)) s.v[k] = !s.v[k]; break;
      case 'setAt': { const o = e.setAt, cc = C(), a = [...(s.v[o.var] || [])]; a[K.ev(o.index, cc)] = clone(K.ev(o.value, cc)); s.v[o.var] = a; break; }
      case 'push': { const o = e.push, a = [...(s.v[o.var] || []), clone(K.ev(o.value, C()))]; if (o.max) while (a.length > o.max) a.shift(); s.v[o.var] = a; break; }
      case 'pop': for (const k of [].concat(e.pop)) s.v[k] = (s.v[k] || []).slice(0, -1); break;
      case 'shift': for (const k of [].concat(e.shift)) s.v[k] = (s.v[k] || []).slice(1); break;
      case 'swap': { const o = e.swap, cc = C(), a = [...s.v[o.var]], i = K.ev(o.a, cc), j = K.ev(o.b, cc); [a[i], a[j]] = [a[j], a[i]]; s.v[o.var] = a; break; }
      case 'cycle': {
        const o = e.cycle, cc = C(), by = o.by === undefined ? 1 : K.ev(o.by, cc), m = K.ev(o.mod, cc);
        if (o.index !== undefined) { const a = [...s.v[o.var]], i = K.ev(o.index, cc); a[i] = K.pmod(a[i] + by, m); s.v[o.var] = a; }
        else s.v[o.var] = K.pmod((+s.v[o.var] || 0) + by, m);
        break;
      }
      case 'reset': for (const k of [].concat(e.reset)) s.v[k] = clone(P.state[k]); break;
      case 'give': case 'take': {
        const v = e[op], cc = C(), list2 = typeof v === 'string' ? [[v, 1]] : Array.isArray(v) ? v.map(x => [x, 1]) : Object.entries(v).map(([k, n]) => [k, K.ev(n, cc)]);
        for (const [id, n] of list2) {
          if (op === 'give') s.inv[id] = (s.inv[id] || 0) + (+n);
          else { s.inv[id] = Math.max(0, (s.inv[id] || 0) - (+n)); if (!s.inv[id]) { delete s.inv[id]; if (s.sel === id) { s.sel = null; s.msg = ''; } } }
        }
        break;
      }
      case 'select': s.sel = K.ev(e.select, C()); break;
      case 'deselect': s.sel = null; break;
      case 'say': s.msg = K.text(e.say, C()); break;
      case 'fb': { const v = e.fb; if (v && typeof v === 'object') { s.fb = K.text(v.text, C()); s.fbOk = !!v.ok; } else { s.fb = K.text(v, C()); s.fbOk = false; } break; }
      case 'wrong': rt.sfx('wrong'); s.fb = K.text(e.wrong, C()); s.fbOk = false; s.shake++; s.wrongs++; break;
      case 'shake': s.shake++; break;
      case 'sfx': rt.sfx(e.sfx); break;
      case 'open': rt.openView(s, e.open); break;
      case 'close': if (s.view) rt.closeView(s); break;
      case 'goWall': rt.enterWall(s, P.wallIndex[e.goWall] ?? s.wall); break;
      case 'turn': rt.enterWall(s, K.pmod(s.wall + (+e.turn || 1), P.walls.length)); break;
      case 'delay': { const then = e.then, l2 = {...loc}; rt.later(e.delay, () => rt.act(then, l2)); break; }
      case 'banner': s.banner = K.text(e.banner, C()); break;
      case 'escape': escape(rt, s, e.escape && typeof e.escape === 'object' ? e.escape : {}); break;
      case 'finish': s.screen = 'results'; if (rt.hooks.closeHints) rt.hooks.closeHints(); break;
      case 'stop': return STOP;
      case 'run': exec(rt, e.run, s, {...loc}); break;
      case 'log': console.log('[puzzle]', K.ev('=' + e.log, C())); break;
    }
  }
  return 0;
}
/* The standard ending: stop the clock, close the close-up, show the exit, banner, results. */
function escape(rt, s, o) {
  if (s.escaped) return;
  const P = rt.P, T = {close: 1100, banner: 2800, finish: 5000, ...(o.timing || {})};
  s.escaped = true; s.endedAt = Date.now();
  if (rt.hooks.closeHints) rt.hooks.closeHints();
  rt.later(T.close, () => rt.update(st => {
    st.view = null; st.fb = '';
    if (o.wall !== undefined) st.wall = P.wallIndex[o.wall] ?? st.wall;
    if (o.set) for (const [k, v] of Object.entries(o.set)) st.v[k] = clone(K.ev(v, rt.ctx(st)));
  }));
  rt.later(T.banner, () => rt.update(st => { st.banner = K.text(o.banner || P.text.escaped, rt.ctx(st)); }));
  rt.later(T.finish, () => rt.update(st => { st.screen = 'results'; if (rt.hooks.closeHints) rt.hooks.closeHints(); }));
}
function applyRules(rt, s) {
  const P = rt.P; if (!P.rules.length || s.screen !== 'game') return;
  for (let pass = 0; pass < 6; pass++) {
    let fired = false;
    P.rules.forEach((r, i) => {
      const now = K.cond(r.when, rt.ctx(s));
      if (now && !s.rf[i] && (r.once === false || !s.rd[i])) { s.rf[i] = true; s.rd[i] = (s.rd[i] || 0) + 1; exec(rt, r.do, s, {}); fired = true; }
      else if (!now) s.rf[i] = false;
    });
    if (!fired) break;
  }
}

/* ---------------------------------------------------------------- drawing */
const KINDS = K.NODE_KINDS;
const OPEN = new Set(['line', 'wave', 'rain', 'arc', 'zigzag', 'crack', 'spiral']);
function col(P, v) {
  if (v == null || v === '') return v === '' ? undefined : v;
  v = String(v);
  if (Object.prototype.hasOwnProperty.call(P.palette, v)) return P.palette[v];
  return v[0] === '@' ? `url(#${v.slice(1)})` : v;
}
function attrs(P, n, c, kind) {
  const a = {};
  const pen = n.pen ? {stroke: col(P, 'ink'), strokeWidth: 3, strokeLinejoin: 'round', strokeLinecap: 'round'} : null;
  if (pen) Object.assign(a, pen);
  if (n.fill !== undefined) a.fill = col(P, K.ev(n.fill, c));
  else if (OPEN.has(kind) || (kind === 'poly' && n.open)) a.fill = 'none';
  if (n.stroke !== undefined) a.stroke = col(P, K.ev(n.stroke, c));
  if (n.sw !== undefined) a.strokeWidth = K.ev(n.sw, c);
  if (n.opacity !== undefined) a.opacity = K.ev(n.opacity, c);
  if (n.fo !== undefined) a.fillOpacity = K.ev(n.fo, c);
  if (n.so !== undefined) a.strokeOpacity = K.ev(n.so, c);
  if (n.dash !== undefined) a.strokeDasharray = K.ev(n.dash, c);
  if (n.lj) a.strokeLinejoin = n.lj;
  if (n.lc) a.strokeLinecap = n.lc;
  if (n.cls) { const cl = K.text(n.cls, c).trim(); if (cl) a.className = cl; }
  if (n.pe) a.pointerEvents = n.pe;
  if (n.clip) a.clipPath = `url(#${n.clip})`;
  if (n.mask) a.mask = `url(#${n.mask})`;
  if (n.filter) a.filter = col(P, n.filter);
  if (n.blur) a.filter = `url(#blur${n.blur})`;
  let tf = n.transform ? K.text(n.transform, c) : '';
  if (n.at !== undefined) { const [x, y] = K.ev(n.at, c); tf += ` translate(${x} ${y})`; }
  if (n.rotate !== undefined) { const r = K.ev(n.rotate, c), o = n.origin ? K.ev(n.origin, c) : null; tf += o ? ` rotate(${r} ${o[0]} ${o[1]})` : ` rotate(${r})`; }
  if (n.scale !== undefined) { const sc = K.ev(n.scale, c); tf += Array.isArray(sc) ? ` scale(${sc[0]} ${sc[1]})` : ` scale(${sc})`; }
  if (tf.trim()) a.transform = tf.trim();
  const style = {};
  if (n.cssRotate !== undefined) style.transform = `rotate(${K.ev(n.cssRotate, c)}deg)`;
  if (n.cssTransform !== undefined) style.transform = K.text(n.cssTransform, c);
  if (n.style) Object.assign(style, n.style);
  if (Object.keys(style).length) a.style = style;
  return a;
}
function drawList(nodes, c, L, path, M) {
  if (nodes == null) return null;
  if (!Array.isArray(nodes)) nodes = [nodes];
  return nodes.map((n, i) => draw(n, c, L, path + '/' + i, M, i));
}
function draw(n, c, L, path, M, key) {
  if (!n || typeof n !== 'object') return null;
  const kind = KINDS.find(k => k in n);
  if (!kind) return null;
  if ('when' in n && !K.cond(n.when, c)) return null;
  const P = M.P, a = attrs(P, n, c, kind);
  const seed = K.hash(n.seed !== undefined ? 'seed:' + n.seed : path);
  let el;
  switch (kind) {
    case 'g': {
      let cp = null;
      // the id comes from the path, so repeats of one clip are identical and any of them can serve
      if (n.clipPath) { const id = 'cp' + K.hash(n.clipPath).toString(36); cp = h('clipPath', {id}, h('path', {d: n.clipPath})); a.clipPath = `url(#${id})`; }
      el = h('g', a, cp, drawList(n.g, c, L, path, M)); break;
    }
    case 'repeat': {
      const src = K.ev(n.repeat, c);
      const arr = typeof src === 'number' ? [...Array(Math.max(0, src | 0)).keys()] : Array.isArray(src) ? src : [];
      const as = n.as || 'it', ix = n.index || 'i';
      el = h('g', a, arr.map((it, i) => {
        const loc = {[as]: it, [ix]: i};
        return h(Fragment, {key: i}, drawList(n.g, K.scope(c, loc), {...L, ...loc}, path + '.' + i, M));
      }));
      break;
    }
    case 'use': {
      const symName = K.ev(n.use, c), sym = P.symbols[symName]; if (!sym) return null;
      const loc = {...sym.params};
      if (n.with) for (const [k, v] of Object.entries(n.with)) loc[k] = K.ev(v, c);
      el = h('g', a, drawList(sym.g, K.scope(c, loc), {...L, ...loc}, 's:' + symName + (n.seed !== undefined ? '#' + n.seed : ''), M));
      break;
    }
    case 'embed': {
      const [x, y, w, hh] = K.ev(n.embed, c);
      const fit = n.fit === 'meet' ? 'xMidYMid meet' : n.fit === 'none' ? 'none' : 'xMidYMid slice';
      el = h('svg', {x, y, width: w, height: hh, viewBox: n.viewBox, preserveAspectRatio: fit}, h('g', a, drawList(n.g, c, L, path, M)));
      break;
    }
    case 'text': {
      const [x, y] = n.at !== undefined ? K.ev(n.at, c) : [0, 0];
      delete a.transform;
      const tf = n.transform ? K.text(n.transform, c) : (n.rotate !== undefined ? `rotate(${K.ev(n.rotate, c)} ${x} ${y})` : undefined);
      const size = K.ev(n.size ?? 16, c);
      const props = {...a, x, y, transform: tf, textAnchor: n.anchor || 'middle', fontSize: size, style: {fontFamily: fontStack(n.font), ...(a.style || {})},
        fill: a.fill ?? col(P, 'ink'), stroke: a.stroke ?? 'none'};
      if (n.weight) props.fontWeight = n.weight;
      if (n.spacing !== undefined) props.letterSpacing = n.spacing;
      if (n.italic) props.fontStyle = 'italic';
      if (n.baseline) props.dominantBaseline = n.baseline;
      if (n.lines) el = h('text', props, K.ev(n.lines, c).map((ln, i) => h('tspan', {key: i, x, dy: i ? (n.lh || 1.25) * size : 0}, K.text(ln, c))));
      else el = h('text', props, K.text(n.text, c));
      break;
    }
    case 'path': el = h('path', {...a, d: K.isExpr(n.path) ? K.ev(n.path, c) : n.path}); break;
    case 'image': {
      const [x, y] = n.at !== undefined ? K.ev(n.at, c) : [0, 0], [w, hh] = n.size ? K.ev(n.size, c) : [100, 100];
      if (!/^data:image\//.test(n.image)) return null;
      delete a.transform; el = h('image', {...a, href: n.image, x, y, width: w, height: hh}); break;
    }
    default: {
      const args = K.ev(n[kind], c);
      if (n.exact) {
        if (kind === 'rect') el = h('rect', {...a, x: args[0], y: args[1], width: args[2], height: args[3], rx: n.rx});
        else if (kind === 'circle') el = h('circle', {...a, cx: args[0], cy: args[1], r: args[2]});
        else if (kind === 'ellipse') el = h('ellipse', {...a, cx: args[0], cy: args[1], rx: args[2], ry: args[3]});
        else if (kind === 'line') el = h('path', {...a, d: `M${args[0]} ${args[1]} L${args[2]} ${args[3]}`});
        else if (kind === 'poly') el = h('path', {...a, d: 'M' + args.map(p => p.join(' ')).join(' L') + (n.open ? '' : ' Z')});
        else el = h('path', {...a, d: K.shapePath(kind, args, seed, kind === 'poly' ? {j: 0, open: n.open} : null)});
      } else {
        el = h('path', {...a, d: K.shapePath(kind, args, seed, kind === 'poly' ? {j: n.j, open: n.open} : null)});
      }
    }
  }
  return wrap(n, el, c, L, M, key);
}
/* Interactions on a drawing node: hotspots (walls), click targets, drag and hold. */
function wrap(n, el, c, L, M, key) {
  if (n.hot) {
    if (!M.live) return h('g', {key}, el);
    const hot = n.hot, label = K.text(hot.label, c);
    const go = () => { M.setHov && M.setHov(null); if (hot.open) M.onPick(hot.open); else M.act(hot.onClick, L); };
    const [bx, by, bw, bh] = K.ev(hot.box, c);
    const tip = hot.tip ? K.ev(hot.tip, c) : [bx + bw / 2, by - 16];
    return h('g', {key, className: 'hot', role: 'button', tabIndex: 0, 'aria-label': label, onClick: go, onKeyDown: kd(go),
      onMouseEnter: () => M.setHov({label, tip}), onMouseLeave: () => M.setHov(null), onFocus: () => M.setHov({label, tip}), onBlur: () => M.setHov(null)},
      h('rect', {x: bx, y: by, width: bw, height: bh, fill: 'transparent', stroke: 'none'}), el);
  }
  if (n.drag || n.hold) {
    if (!M.interactive) return h('g', {key}, el);
    return h(Grab, {key, n, el, c, L, M});
  }
  if (n.onClick) {
    if (!M.interactive) return h('g', {key}, el);
    const go = () => M.act(n.onClick, L);
    const tab = n.tab === undefined ? 0 : (K.cond(n.tab, c) ? 0 : -1);
    return h('g', {key, className: 'sock', role: 'button', tabIndex: tab, 'aria-label': n.label ? K.text(n.label, c) : undefined, onClick: go, onKeyDown: kd(go)}, el);
  }
  return el.key == null ? React.cloneElement(el, {key}) : el;
}
function Grab({n, el, c, L, M}) {
  const ref = useRef(null), st = useRef(null);
  const rt = M.rt, P = rt.P;
  const d = n.drag, hold = n.hold;
  const label = n.label ? K.text(n.label, c) : undefined;
  const setVal = (val, final) => rt.update(s => {
    const cur = s.v[d.var];
    if (cur !== val) { s.v[d.var] = val; rt.sfx(d.sfx || 'tick'); if (d.onChange) exec(rt, d.onChange, s, {...L, v: val}); }
    if (final && d.onRelease) exec(rt, d.onRelease, s, {...L, v: val});
  });
  const norm = raw => {
    const step = d.step || 1;
    let v = Math.round(raw / step) * step;
    if (d.min !== undefined) v = Math.max(d.min, v);
    if (d.max !== undefined) v = Math.min(d.max, v);
    if (d.mode === 'rotate' && d.wrap !== false && d.min === undefined && d.max === undefined) v = K.pmod(v, d.wrap || 360);
    return v;
  };
  const local = e => {
    const g = ref.current, parent = g.parentNode, m = parent.getScreenCTM();
    const pt = g.ownerSVGElement.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY;
    return pt.matrixTransform(m.inverse());
  };
  const down = e => {
    e.preventDefault(); ref.current.setPointerCapture(e.pointerId);
    document.body.classList.add('dragging');
    if (d) {
      const p = local(e), v0 = +M.s.v[d.var] || 0;
      const [cx, cy] = d.center ? K.ev(d.center, c) : [0, 0];
      st.current = {p0: p, v0, cx, cy, a0: Math.atan2(p.y - cy, p.x - cx), acc: 0, last: Math.atan2(p.y - cy, p.x - cx), val: v0};
    }
    if (hold) {
      const t0 = performance.now(), ms = hold.ms || 1200;
      const tick2 = () => {
        if (!st.current || !st.current.holding) return;
        const k = Math.min(1, (performance.now() - t0) / ms);
        if (hold.var) rt.update(s => { s.v[hold.var] = Math.round(k * 100) / 100; });
        if (k >= 1) { st.current.holding = false; rt.act(hold.onComplete, L); return; }
        st.current.raf = requestAnimationFrame(tick2);
      };
      st.current = {...(st.current || {}), holding: true};
      if (hold.sfx) rt.sfx(hold.sfx);
      st.current.raf = requestAnimationFrame(tick2);
    }
  };
  const move = e => {
    const S = st.current; if (!S || !d) return;
    const p = local(e);
    let raw;
    if (d.mode === 'rotate') {
      const a = Math.atan2(p.y - S.cy, p.x - S.cx);
      let da = a - S.last; if (da > Math.PI) da -= 2 * Math.PI; if (da < -Math.PI) da += 2 * Math.PI;
      S.acc += da; S.last = a;
      raw = S.v0 + S.acc * 180 / Math.PI * (d.ratio || 1);
    } else {
      const delta = d.axis === 'y' ? p.y - S.p0.y : p.x - S.p0.x;
      raw = S.v0 + delta / (d.scale || 1);
    }
    const v = norm(raw);
    if (v !== S.val) { S.val = v; setVal(v, false); }
  };
  const up = () => {
    document.body.classList.remove('dragging');
    const S = st.current; if (!S) return;
    if (S.holding) { S.holding = false; cancelAnimationFrame(S.raf); rt.update(s => { if (hold.var && !hold.keep) s.v[hold.var] = 0; if (hold.early) s.msg = K.text(hold.early, c); }); }
    if (d) setVal(S.val, true);
    st.current = null;
  };
  const key = e => {
    if (!d) { if (hold && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); rt.act(hold.onComplete, L); } return; }
    const k = {ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1}[e.key];
    if (k) { e.preventDefault(); setVal(norm((+M.s.v[d.var] || 0) + k * (d.step || 1)), true); }
  };
  return h('g', {ref, className: 'grab', role: d ? 'slider' : 'button', tabIndex: 0, 'aria-label': label,
    'aria-valuenow': d ? M.s.v[d.var] : undefined, onPointerDown: down, onPointerMove: move, onPointerUp: up, onPointerCancel: up, onKeyDown: key, style: {touchAction: 'none'}}, el);
}

/* ---------------------------------------------------------------- shared svg defs */
let NOISE = '';
try { const cv = document.createElement('canvas'); cv.width = cv.height = 160; const x = cv.getContext('2d'), d = x.createImageData(160, 160); for (let i = 0; i < d.data.length; i += 4) { const v = Math.random() < .5 ? 30 : 240; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = Math.random() * 26 | 0; } x.putImageData(d, 0, 0); NOISE = cv.toDataURL(); } catch (e) {}
function Pattern({id, p, P}) {
  const s = p.size || 12, fg = col(P, p.color || 'ink'), bg = p.bg ? col(P, p.bg) : 'none', w = p.width || 2;
  let kids;
  switch (p.kind) {
    case 'dots': kids = [h('rect', {key: 0, width: s, height: s, fill: bg}), h('circle', {key: 1, cx: s / 2, cy: s / 2, r: w, fill: fg})]; break;
    case 'checks': kids = [h('rect', {key: 0, width: s, height: s, fill: bg}), h('rect', {key: 1, width: s / 2, height: s / 2, fill: fg}), h('rect', {key: 2, x: s / 2, y: s / 2, width: s / 2, height: s / 2, fill: fg})]; break;
    case 'grid': kids = [h('rect', {key: 0, width: s, height: s, fill: bg}), h('path', {key: 1, d: `M0 0 H${s} M0 0 V${s}`, stroke: fg, strokeWidth: w, fill: 'none'})]; break;
    case 'bricks': kids = [h('rect', {key: 0, width: s * 2, height: s, fill: bg}), h('path', {key: 1, d: `M0 0 H${s * 2} M0 ${s / 2} H${s * 2} M${s / 2} 0 V${s / 2} M${s * 1.5} ${s / 2} V${s}`, stroke: fg, strokeWidth: w, fill: 'none'})]; break;
    case 'custom': kids = drawList(p.g, {get: () => undefined, count: () => 0, seen: () => false}, {}, 'p:' + id, {P}); break;
    default: kids = [h('rect', {key: 0, width: s, height: s, fill: bg}), h('rect', {key: 1, width: w, height: s, fill: fg})];
  }
  const ww = p.kind === 'bricks' ? s * 2 : s;
  return h('pattern', {id, width: ww, height: s, patternUnits: 'userSpaceOnUse', patternTransform: p.angle ? `rotate(${p.angle})` : undefined}, kids);
}
function Defs({P}) {
  const D = P.defs || {}, c0 = {get: () => undefined, count: () => 0, seen: () => false};
  const grads = Object.entries(D.gradients || {}).map(([id, g]) => {
    const stops = (g.stops || []).map((s, i) => h('stop', {key: i, offset: s[0], stopColor: col(P, s[1]), stopOpacity: s[2]}));
    return g.type === 'radial'
      ? h('radialGradient', {key: id, id, cx: g.cx, cy: g.cy, r: g.r, fx: g.fx, fy: g.fy}, stops)
      : h('linearGradient', {key: id, id, x1: g.x1 ?? 0, y1: g.y1 ?? 0, x2: g.x2 ?? 0, y2: g.y2 ?? 1}, stops);
  });
  const clips = Object.entries(D.clips || {}).map(([id, nodes]) => h('clipPath', {key: id, id}, drawList(nodes, c0, {}, 'c:' + id, {P})));
  const pats = Object.entries(D.patterns || {}).map(([id, p]) => h(Pattern, {key: id, id, p, P}));
  const blurs = [1, 2, 4, 8].map(b => h('filter', {key: 'b' + b, id: 'blur' + b}, h('feGaussianBlur', {stdDeviation: b})));
  return h('svg', {width: 0, height: 0, style: {position: 'absolute'}, 'aria-hidden': true, focusable: 'false'},
    h('defs', null, grads, h('pattern', {id: 'grain', width: 160, height: 160, patternUnits: 'userSpaceOnUse'}, h('image', {href: NOISE, width: 160, height: 160})), clips, pats, blurs));
}

/* ---------------------------------------------------------------- small icons */
const Chev = ({up}) => h('svg', {width: 22, height: 14, viewBox: '0 0 22 14', 'aria-hidden': true}, h('path', {d: up ? 'M3 11 L11 3 L19 11' : 'M3 3 L11 11 L19 3', fill: 'none', stroke: 'var(--dark)', strokeWidth: 3.5, strokeLinecap: 'round', strokeLinejoin: 'round'}));
const Side = ({left}) => h('svg', {width: 18, height: 28, viewBox: '0 0 18 28', 'aria-hidden': true}, h('path', {d: left ? 'M14 3 L4 14 L14 25' : 'M4 3 L14 14 L4 25', fill: 'none', stroke: 'var(--dark)', strokeWidth: 4, strokeLinecap: 'round', strokeLinejoin: 'round'}));
const Spk = ({off}) => h('svg', {width: 20, height: 20, viewBox: '0 0 24 24', 'aria-hidden': true, fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinejoin: 'round', strokeLinecap: 'round'},
  h('path', {d: 'M4 9h4l5-4v14l-5-4H4z', fill: 'currentColor'}), off ? h('path', {d: 'M17 9l5 6M22 9l-5 6'}) : h('path', {d: 'M17 8.5a5 5 0 0 1 0 7M19.5 6a8.5 8.5 0 0 1 0 12'}));
const PEN = P => ({stroke: col(P, 'ink'), strokeWidth: 3, strokeLinejoin: 'round', strokeLinecap: 'round'});

/* ---------------------------------------------------------------- room */
function Room({P, s, rt, live, onPick, wallIdx}) {
  const [hov, setHov] = useState(null);
  const wi = wallIdx ?? s.wall, w = P.walls[wi];
  const c = rt.ctx(s);
  const M = {P, rt, s, live, interactive: live, setHov, onPick, act: rt.act};
  const [W, H] = P.room.size;
  let tipEl = null;
  if (hov) {
    const tw = hov.label.length * 9.5 + 28, [x, y] = hov.tip;
    tipEl = h('g', {pointerEvents: 'none', stroke: 'none'},
      h('rect', {x: x - tw / 2, y: y - 18, width: tw, height: 32, rx: 9, style: {fill: 'var(--bg)'}, opacity: .9}),
      h('text', {x, y: y + 4, textAnchor: 'middle', fontSize: 18, style: {fontFamily: 'var(--f-body)', fill: 'var(--text)'}}, hov.label));
  }
  return h('svg', {key: w.id, className: 'room', viewBox: `0 0 ${W} ${H}`, preserveAspectRatio: 'xMidYMid meet', role: 'img', 'aria-label': `${P.room.label}, ${(w.name || w.id).toLowerCase()}`},
    h('g', PEN(P),
      drawList(P.room.background, c, {}, 'bg', M),
      drawList(w.g, c, {}, 'w:' + w.id, M),
      P.room.grain === false ? null : h('rect', {width: W, height: H, fill: 'url(#grain)', stroke: 'none', pointerEvents: 'none'}),
      tipEl));
}

/* ---------------------------------------------------------------- close-up blocks */
function inline(str) {
  const out = []; const re = /\*\*(.+?)\*\*|\*(.+?)\*/g; let i = 0, m, k = 0;
  while ((m = re.exec(str))) { if (m.index > i) out.push(str.slice(i, m.index)); out.push(m[1] !== undefined ? h('b', {key: k++}, m[1]) : h('i', {key: k++}, m[2])); i = re.lastIndex; }
  if (i < str.length) out.push(str.slice(i));
  return out;
}
function Sketch({sk, P, c, cls}) {
  if (!sk) return null;
  return h('svg', {className: 'sk ' + (cls || '') + (sk.big ? ' big' : ''), viewBox: sk.viewBox || '0 0 70 80', 'aria-hidden': true},
    h('g', {fill: 'none', stroke: col(P, 'ink'), strokeWidth: 1.6, strokeLinecap: 'round'}, drawList(sk.g, c, {}, 'sk', {P})));
}
function Note({b, P, c}) {
  const style = b.style || 'journal';
  const paras = (b.paragraphs || []).map((p, i) => h('p', {key: i, className: style === 'pinned' ? 'tx' : undefined}, inline(K.text(p, c))));
  const table = b.table && h('table', {className: 'note-table'},
    h('thead', null, h('tr', null, (b.table.head || []).map((t, i) => h('th', {key: i}, K.text(t, c))))),
    h('tbody', null, (K.ev(b.table.rows, c) || []).map((r, i) => h('tr', {key: i}, r.map((t, j) => h('td', {key: j}, K.text(String(t), c)))))));
  const cls = {journal: 'page', pinned: 'tide', letter: 'letter', card: 'card2'}[style] || 'page';
  if (style === 'pinned') return h('div', {className: cls}, h('h3', null, K.text(b.title, c)), b.subtitle ? h('p', null, K.text(b.subtitle, c)) : null, paras, table, h(Sketch, {sk: b.sketch, P, c}));
  return h('div', {className: cls}, b.title ? h('h3', null, K.text(b.title, c)) : null, b.subtitle ? h('p', {className: 'small'}, K.text(b.subtitle, c)) : null, paras, table, h(Sketch, {sk: b.sketch, P, c}));
}
function Shk({s, k, on, children}) { return on === false ? children : h('div', {key: k + s.shake, className: s.shake ? 'shk' : ''}, children); }

function Art({b, P, s, rt, path, c}) {
  const vb = b.viewBox.split(/[ ,]+/).map(Number), el = useRef(null), [view, setView] = useState(vb);
  // a close-up of a wall: widen the view to the shape of its box on screen, then slide it back inside the room
  useLayoutEffect(() => {
    if (!b.backdrop) return;
    const fit = () => {
      const r = el.current.clientWidth / el.current.clientHeight, [W, H] = P.room.size; if (!r) return;
      const w = Math.max(vb[2], vb[3] * r), hh = w / r, slide = (c0, len, max) => len >= max ? (max - len) / 2 : Math.min(Math.max(c0 - len / 2, 0), max - len);
      setView([slide(vb[0] + vb[2] / 2, w, W), slide(vb[1] + vb[3] / 2, hh, H), w, hh]);
    };
    const o = new ResizeObserver(fit); o.observe(el.current); fit(); return () => o.disconnect();
  }, [b.viewBox, b.shake && s.shake]); // a shake puts a new svg in place, so watch that one
  const [gx, gy, gw, gh] = b.backdrop ? view : vb;
  // the frame takes the shape of what it shows: tall for a door, wide for a shelf
  const shape = Math.min(Math.max(vb[2] / vb[3], .8), 1.5), frame = b.backdrop && (b.size || 'l') === 'l' ? {aspectRatio: shape, width: `min(92vw, 560px, ${(shape * 56).toFixed(1)}vh)`} : undefined;
  const M = {P, rt, s, live: false, interactive: true, act: rt.act};
  const svg = h('svg', {className: 'art ' + (b.size || 'l') + (b.frame && b.frame !== 'none' ? ' ' + b.frame : '') + (b.backdrop ? ' onwall' : ''), ref: el, style: frame, viewBox: [gx, gy, gw, gh].join(' '), role: 'img', 'aria-label': b.label ? K.text(b.label, c) : undefined},
    h('g', PEN(P),
      b.backdrop ? drawList(P.room.background, c, {}, 'bg', M) : null,
      drawList(b.g, c, {}, path, M),
      b.grain === false || !(b.backdrop || (b.frame && b.frame !== 'none')) ? null : h('rect', {x: gx - gw, y: gy - gh, width: 3 * gw, height: 3 * gh, fill: 'url(#grain)', stroke: 'none', pointerEvents: 'none'})));
  return b.shake ? h(Shk, {s, k: path}, svg) : svg;
}

/* a wheel's arrow: one step per click, and it keeps turning while it is held */
function Arrow({up, label, disabled, step}) {
  const t = useRef(null), spun = useRef(false), fn = useRef(step); fn.current = step;
  const stop = () => { clearTimeout(t.current); t.current = null; };
  useEffect(() => stop, []);
  const down = () => { spun.current = false; stop(); const turn = () => { spun.current = true; fn.current(); t.current = setTimeout(turn, 110); }; t.current = setTimeout(turn, 400); };
  return h('button', {className: 'arr', 'aria-label': label, disabled: disabled || undefined, onPointerDown: down, onPointerUp: stop, onPointerLeave: stop, onPointerCancel: stop, onContextMenu: e => e.preventDefault(),
    onClick: () => { if (spun.current) spun.current = false; else step(); }}, h(Chev, {up}));
}
function Dials({b, P, s, rt, c, path}) {
  const arr = s.v[b.var] || [], n = b.count || arr.length;
  const labels = Array.isArray(b.values) ? b.values : null, N = labels ? labels.length : (b.values || 10);
  const dis = b.disabled !== undefined && K.cond(b.disabled, c);
  const lab = v => labels ? String(labels[v]) : String(v);
  const name = v => b.names ? String(b.names[v]) : lab(v);
  const step = (i, d) => { if (dis) return; rt.update(st => { rt.sfx(b.sfx || 'tick'); const a = [...(st.v[b.var] || [])]; a[i] = K.pmod((a[i] || 0) + d, N); st.v[b.var] = a; st.fb = ''; st.fbOk = false; if (b.onChange) exec(rt, b.onChange, st, {i, d}); }); };
  const A = b.aria || {};
  const wheels = h('div', {className: 'wheels'}, [...Array(n).keys()].map(i => {
    const v = arr[i] || 0, loc = {n: i + 1, v, label: name(v)}, cc = K.scope(c, loc);
    const face = b.symbol
      ? h('div', {className: 'fdig', 'aria-label': K.text(A.shows || 'Dial {n} shows {label}', cc)},
          h('svg', {viewBox: b.symbolViewBox || '0 0 60 40'}, h('g', PEN(P), drawList(b.symbol, K.scope(c, {v, i}), {v, i}, path + '.sym', {P}))))
      : h('div', {className: 'dig', 'aria-label': K.text(A.shows || 'Wheel {n} shows {label}', cc)},
          h('span', null, lab(K.pmod(v + 1, N))), h('b', null, lab(v)), h('span', null, lab(K.pmod(v - 1, N))));
    return h('div', {className: 'wheel', key: i},
      h(Arrow, {up: true, label: K.text(A.up || 'Turn wheel {n} up', cc), step: () => step(i, 1), disabled: dis}),
      face,
      h(Arrow, {up: false, label: K.text(A.down || 'Turn wheel {n} down', cc), step: () => step(i, -1), disabled: dis}));
  }));
  const sub = b.submit && h('button', {className: 'main', onClick: () => rt.act(b.submit.onClick), disabled: dis || (b.submit.disabled !== undefined && K.cond(b.submit.disabled, c)) || undefined}, K.text(b.submit.label || 'TRY', c));
  if (b.look === 'lock') {
    const hasBolt = b.bolt !== undefined;
    return h('div', {className: 'lockw'},
      h(Shk, {s, k: path}, h('div', {className: 'lock' + (hasBolt ? '' : ' nobolt')}, wheels, hasBolt ? h('div', {className: 'bolt' + (K.cond(b.bolt, c) ? ' open' : '')}) : null)),
      sub);
  }
  return h(Fragment, null, wheels, sub);
}
function Stepper({b, s, rt, c}) {
  return h(Fragment, null, (b.rows || []).map((r, i) => {
    const go = d => rt.update(st => {
      rt.sfx(b.sfx || 'tick');
      let v = (+st.v[r.var] || 0) + d;
      if (r.wrap !== undefined) { const lo = r.min || 0; v = lo + K.pmod(v - lo, r.wrap); }
      else { if (r.min !== undefined) v = Math.max(r.min, v); if (r.max !== undefined) v = Math.min(r.max, v); }
      st.v[r.var] = v; st.fb = ''; st.fbOk = false;
      if (b.onChange) exec(rt, b.onChange, st, {d, row: i});
    });
    const ar = r.aria || [];
    return h('div', {className: 'row', key: i}, h('span', null, K.text(r.label, c)),
      h('button', {className: 'tb', 'aria-label': ar[0] ? K.text(ar[0], c) : undefined, onClick: () => go(-r.step)}, r.minus || '−'),
      h('button', {className: 'tb', 'aria-label': ar[1] ? K.text(ar[1], c) : undefined, onClick: () => go(r.step)}, r.plus || '+'));
  }));
}
function Keypad({b, P, s, rt, c, path}) {
  const entry = s.v[b.var] || [];
  const keys = b.keys || '1 2 3 4 5 6 7 8 9 0'.split(' ');
  const kv = k => typeof k === 'object' ? (k.value ?? k.label) : k;
  const kl = k => typeof k === 'object' ? (k.label ?? String(k.value)) : String(k);
  const press = k => rt.update(st => {
    rt.sfx(b.sfx || 'click');
    let a = [...(st.v[b.var] || [])];
    if (b.length && a.length >= b.length) a = b.roll ? a.slice(1) : [];
    a.push(kv(k)); st.v[b.var] = a; st.fb = ''; st.fbOk = false;
    if (b.onPress) exec(rt, b.onPress, st, {key: kv(k)});
    if (b.auto && b.length && a.length === b.length && b.onSubmit) exec(rt, b.onSubmit, st, {});
  });
  const symOf = v => { const k = keys.find(x => deqKey(kv(x), v)); return k && typeof k === 'object' && k.symbol ? k : null; };
  const disp = b.display !== false && h('div', {className: 'kdisp', 'aria-live': 'polite', 'aria-label': 'Entered: ' + entry.join(' ')},
    entry.map((v, i) => { const sk = symOf(v); return sk ? h('svg', {key: i, viewBox: b.symbolViewBox || '0 0 40 40'}, h('g', PEN(P), drawList(sk.symbol, K.scope(c, {v, i}), {v, i}, path + '.k', {P}))) : h('span', {key: i}, b.mask ? '•' : String(kl(keys.find(x => deqKey(kv(x), v)) ?? v))); }),
    b.length ? [...Array(Math.max(0, b.length - entry.length)).keys()].map(i => h('i', {key: 'e' + i})) : null);
  const grid = h('div', {className: 'keys', style: {gridTemplateColumns: `repeat(${b.cols || 3}, auto)`}}, keys.map((k, i) =>
    h('button', {key: i, className: 'key', 'aria-label': typeof k === 'object' && k.aria ? k.aria : kl(k), onClick: () => press(k)},
      typeof k === 'object' && k.symbol ? h('svg', {viewBox: b.symbolViewBox || '0 0 40 40', 'aria-hidden': true}, h('g', PEN(P), drawList(k.symbol, K.scope(c, {v: kv(k), i}), {v: kv(k), i}, path + '.k', {P}))) : kl(k))));
  const ctl = h('div', {className: 'hrow'},
    b.clear !== false ? h('button', {className: 'tb', onClick: () => rt.update(st => { rt.sfx('click'); st.v[b.var] = []; })}, b.clear || 'Clear') : null,
    b.submit ? h('button', {className: 'main', onClick: () => rt.act(b.onSubmit)}, K.text(b.submit, c)) : null);
  return h(Shk, {s, k: path}, h('div', {className: 'kpad ' + (b.look || '')}, disp, grid, ctl));
}
const deqKey = (a, b) => K.deq(a, b);
function Switches({b, s, rt, c}) {
  const arr = s.v[b.var] || [], n = b.count || arr.length;
  const flip = i => rt.update(st => {
    rt.sfx(b.sfx || 'switch');
    const a = [...(st.v[b.var] || [])];
    for (const j of [i, ...((b.links && b.links[i]) || [])]) a[j] = a[j] ? 0 : 1;
    st.v[b.var] = a; st.fb = ''; st.fbOk = false;
    if (b.onChange) exec(rt, b.onChange, st, {i});
  });
  return h('div', {className: 'sws'}, [...Array(n).keys()].map(i => {
    const on = !!arr[i], lab = b.labels ? K.text(String(b.labels[i]), c) : String(i + 1);
    return h('button', {key: i, className: 'sw ' + (b.look || 'toggle') + (on ? ' on' : ''), 'aria-pressed': on, 'aria-label': `${b.name || 'Switch'} ${lab}`, onClick: () => flip(i)},
      b.lamps !== false ? h('span', {className: 'lamp'}) : null, h('span', {className: 'base'}, h('span', {className: 'knob'})), h('span', null, lab));
  }));
}
function Slider({b, s, rt, c}) {
  const v = +s.v[b.var] || 0;
  const set = (val, final) => rt.update(st => {
    if (st.v[b.var] !== val) { st.v[b.var] = val; rt.sfx(b.sfx || 'tick'); if (b.onChange) exec(rt, b.onChange, st, {v: val}); }
    if (final && b.onRelease) exec(rt, b.onRelease, st, {v: val});
  });
  return h('label', {className: 'sld' + (b.orient === 'v' ? ' v' : '')},
    b.label ? h('span', null, K.text(b.label, c)) : null,
    h('input', {type: 'range', 'aria-label': b.label ? K.text(b.label, c) : undefined, min: b.min ?? 0, max: b.max ?? 10, step: b.step ?? 1, value: v, onChange: e => set(+e.target.value, false), onPointerUp: e => set(+e.target.value, true), onKeyUp: e => set(+e.target.value, true)}),
    b.marks ? h('span', {className: 'marks'}, b.marks.map((m, i) => h('span', {key: i}, K.text(String(m), c)))) : null,
    b.show ? h('b', null, K.text(b.show, K.scope(c, {v}))) : null);
}
function Rotor({b, P, s, rt, c, path}) {
  const v = +s.v[b.var] || 0, ref = useRef(null), st = useRef(null);
  const step = b.step || 30;
  const norm = raw => { let x = Math.round(raw / step) * step; if (b.min !== undefined) x = Math.max(b.min, x); if (b.max !== undefined) x = Math.min(b.max, x); if (b.min === undefined && b.max === undefined && b.wrap !== false) x = K.pmod(x, b.wrap || 360); return x; };
  const set = (val, final) => rt.update(S => {
    if (S.v[b.var] !== val) { S.v[b.var] = val; rt.sfx(b.sfx || 'tick'); if (b.onChange) exec(rt, b.onChange, S, {v: val}); }
    if (final && b.onRelease) exec(rt, b.onRelease, S, {v: val});
  });
  const ang = e => { const r = ref.current.getBoundingClientRect(); return Math.atan2(e.clientY - (r.top + r.height / 2), e.clientX - (r.left + r.width / 2)); };
  const down = e => { e.preventDefault(); ref.current.setPointerCapture(e.pointerId); const a = ang(e); st.current = {last: a, acc: 0, v0: v, val: v}; };
  const move = e => { const S = st.current; if (!S) return; const a = ang(e); let da = a - S.last; if (da > Math.PI) da -= 2 * Math.PI; if (da < -Math.PI) da += 2 * Math.PI; S.acc += da; S.last = a; const nv = norm(S.v0 + S.acc * 180 / Math.PI); if (nv !== S.val) { S.val = nv; set(nv, false); } };
  const up = () => { const S = st.current; if (S) set(S.val, true); st.current = null; };
  const key = e => { const k = {ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1}[e.key]; if (k) { e.preventDefault(); set(norm(v + k * step), true); } };
  const cc = K.scope(c, {v});
  return h('div', {className: 'rotor'},
    h('svg', {ref, viewBox: '-110 -110 220 220', role: 'slider', tabIndex: 0, 'aria-label': b.label ? K.text(b.label, cc) : 'Dial', 'aria-valuenow': v,
      onPointerDown: down, onPointerMove: move, onPointerUp: up, onPointerCancel: up, onKeyDown: key},
      h('g', PEN(P),
        b.dial ? drawList(b.dial, cc, {v}, path + '.d', {P}) : h('circle', {r: 100, fill: col(P, 'brass') || '#c4a04c'}),
        h('g', {style: {transform: `rotate(${v}deg)`, transition: st.current ? 'none' : 'transform .25s cubic-bezier(.3,1.4,.6,1)'}},
          b.face ? drawList(b.face, cc, {v}, path + '.f', {P}) : [h('circle', {key: 0, r: 70, fill: col(P, 'brassD') || '#8f702d'}), h('path', {key: 1, d: 'M0 -66 L0 -30', strokeWidth: 8})]))),
    b.show ? h('span', null, K.text(b.show, cc)) : null);
}
function Grid({b, P, s, rt, c, path}) {
  const arr = s.v[b.var] || [], R = b.rows || 3, C = b.cols || 3, mode = b.mode || 'cycle';
  const picked = s.pick[b.var];
  const empty = b.empty ?? -1;
  const click = i => rt.update(st => {
    const a = [...(st.v[b.var] || [])], r = Math.floor(i / C), cc = i % C;
    const nb = [[r - 1, cc], [r + 1, cc], [r, cc - 1], [r, cc + 1]].filter(([y, x]) => y >= 0 && y < R && x >= 0 && x < C).map(([y, x]) => y * C + x);
    let changed = true;
    if (mode === 'cycle') a[i] = K.pmod((a[i] || 0) + 1, b.n || 2);
    else if (mode === 'rotate') a[i] = K.pmod((a[i] || 0) + 1, b.n || 4);
    else if (mode === 'toggle') a[i] = a[i] ? 0 : 1;
    else if (mode === 'lightsout') for (const j of [i, ...nb]) a[j] = a[j] ? 0 : 1;
    else if (mode === 'swap') {
      const p = st.pick[b.var];
      if (p === undefined || p === null) { st.pick[b.var] = i; changed = false; }
      else { if (p !== i) [a[p], a[i]] = [a[i], a[p]]; else changed = false; st.pick[b.var] = null; }
    } else if (mode === 'slide') {
      const e = nb.find(j => a[j] === empty);
      if (e === undefined) changed = false; else [a[e], a[i]] = [a[i], a[e]];
    }
    rt.sfx(changed ? (b.sfx || 'click') : 'click');
    st.v[b.var] = a; st.fb = ''; st.fbOk = false;
    if (changed && b.onChange) exec(rt, b.onChange, st, {i});
  });
  const vb = b.cellViewBox || '0 0 100 100', [vx, vy, vw, vh] = vb.split(/[ ,]+/).map(Number);
  const style = {gridTemplateColumns: `repeat(${C}, auto)`};
  if (b.cellSize) style['--cs'] = b.cellSize + 'px';
  if (b.cellSizeMobile) style['--csm'] = b.cellSizeMobile + 'px';
  const A = b.aria || 'Tile {i+1}';
  return h(Shk, {s, k: path, on: !!b.shake}, h('div', {className: 'grid', style}, [...Array(R * C).keys()].map(i => {
    const v = arr[i], loc = {v, i, r: Math.floor(i / C), c: i % C, picked: picked === i}, cc = K.scope(c, loc);
    const content = drawList(b.cell, cc, loc, path + '.c', {P});
    const isEmpty = mode === 'slide' && v === empty;
    return h('button', {key: i, className: 'cell' + (picked === i ? ' picked' : '') + (isEmpty ? ' empty' : ''), 'aria-label': K.text(A, cc), onClick: () => click(i)},
      isEmpty ? null : h('svg', {viewBox: vb, 'aria-hidden': true},
        h('g', PEN(P), mode === 'rotate' ? h('g', {style: {transform: `rotate(${(v || 0) * 360 / (b.n || 4)}deg)`, transformOrigin: `${vx + vw / 2}px ${vy + vh / 2}px`, transition: 'transform .25s cubic-bezier(.3,1.4,.6,1)'}}, content) : content)));
  })));
}

function Block({b, P, s, rt, path}) {
  const c = rt.ctx(s);
  if (!b || ('when' in b && !K.cond(b.when, c))) return null;
  const kids = list => (list || []).map((x, i) => h(Block, {key: i, b: x, P, s, rt, path: path + '.' + i}));
  switch (b.type) {
    case 'art': return h(Art, {b, P, s, rt, path, c});
    case 'note': return h(Note, {b, P, c});
    case 'controls': return h('div', {className: 'ctl'}, kids(b.children));
    case 'row': return h('div', {className: 'hrow'}, kids(b.children));
    case 'dials': return h(Dials, {b, P, s, rt, c, path});
    case 'stepper': return h(Stepper, {b, s, rt, c});
    case 'button': return h('button', {className: 'main' + (b.style === 'alt' ? ' alt' : ''), onClick: () => rt.act(b.onClick), disabled: (b.disabled !== undefined && K.cond(b.disabled, c)) || undefined}, K.text(b.label, c));
    case 'collect': return h(Fragment, null, h('p', {className: 'cap ok'}, K.text(b.label, c)), h('button', {className: 'main', onClick: () => rt.act(b.onClick)}, K.text(b.button || P.text.collect, c)));
    case 'text': return h('p', {className: b.style === 'ok' ? 'cap ok' : b.style === 'cap' ? 'cap' : 'small'}, K.text(b.text, c));
    case 'keypad': return h(Keypad, {b, P, s, rt, c, path});
    case 'switches': return h(Switches, {b, s, rt, c});
    case 'slider': return h(Slider, {b, s, rt, c});
    case 'rotor': return h(Rotor, {b, P, s, rt, c, path});
    case 'grid': return h(Grid, {b, P, s, rt, c, path});
  }
  return null;
}

/* ---------------------------------------------------------------- the game */
function Timer({a, b, label}) {
  const [, tk] = useState(0);
  useEffect(() => { if (b) return; const i = setInterval(() => tk(x => x + 1), 500); return () => clearInterval(i); }, [b]);
  return h('span', {className: 'timer', role: 'timer', 'aria-label': label}, fmt((b || Date.now()) - a));
}
function ItemIcon({P, id}) {
  const it = P.items[id], ic = it.icon || {};
  return h('svg', {viewBox: ic.viewBox || '-20 -20 40 40', 'aria-hidden': true},
    h('g', {stroke: col(P, 'ink'), strokeWidth: ic.sw ?? 2, strokeLinejoin: 'round'}, drawList(ic.g, {get: () => undefined, count: () => 0, seen: () => false}, {}, 'i:' + id, {P})));
}

function Game({P}) {
  const [s, setS] = useState(() => fresh(P));
  const [hintOpen, setHintOpen] = useState(false);
  const [rc, setRc] = useState(false);
  const [cp, setCp] = useState('');
  const ref = useRef(s);
  const rtRef = useRef(null);
  if (!rtRef.current) rtRef.current = makeRuntime(P, () => ref.current, ns => { ref.current = ns; setS(ns); });
  const rt = rtRef.current;
  rt.hooks.closeHints = () => setHintOpen(false);
  const scr = useRef(null);
  const T = P.text;
  useEffect(() => () => rt.clear(), []);
  // on a phone the reply can be below the fold of a tall close-up
  useEffect(() => { if (s.fb) document.querySelector('.view .cap')?.scrollIntoView({block: 'nearest'}); }, [s.fb, s.shake]);
  useEffect(() => { SND.muted = s.muted; if (SND.m) SND.m.gain.value = s.muted ? 0 : .8; }, [s.muted]);
  useEffect(() => { const e = scr.current; if (e) e.scrollLeft = (e.scrollWidth - e.clientWidth) / 2; }, [s.screen, s.startedAt, s.wall]);
  // the footer says what is in hand, or nothing; older messages go when the player moves on
  const selMsg = st => { const id = validSel(st); return id ? K.text(P.items[id].view ? T.selectedView : T.selected, K.scope(rt.ctx(st), {name: P.items[id].name})) : ''; };
  const turnWall = d => { if (ref.current.escaped) return; SFX.step(); setHintOpen(false); rt.update(st => { st.msg = selMsg(st); rt.enterWall(st, K.pmod(st.wall + d, P.walls.length)); }); };
  useEffect(() => {
    if (s.screen !== 'game') return;
    const k = e => {
      const cur = ref.current;
      if (e.key === 'Escape') { setHintOpen(false); if (cur.view && !cur.escaped) rt.update(st => rt.closeView(st)); }
      else if (!cur.view && (e.key === 'ArrowLeft' || e.key === 'ArrowRight') && !/INPUT|TEXTAREA/.test(document.activeElement?.tagName || '') && document.activeElement?.getAttribute('role') !== 'slider') { e.preventDefault(); turnWall(e.key === 'ArrowLeft' ? -1 : 1); }
    };
    addEventListener('keydown', k); return () => removeEventListener('keydown', k);
  }, [s.screen]);

  const c = rt.ctx(s);
  const inv = Object.keys(P.items).filter(id => s.inv[id] > 0);
  const sel = validSel(s);
  const start = () => {
    au(); startAmb(P.sound.ambient); SFX.click(); setHintOpen(false); setRc(false); setCp(''); rt.clear();
    const st = {...fresh(P), muted: ref.current.muted, screen: 'game', startedAt: Date.now(), msg: narrow() ? T.startTouch : T.startDesktop};
    st.wall = P.wallIndex[P.intro.start] ?? 0;
    if (P.onStart) exec(rt, P.onStart, st, {});
    rt.commit(st);
  };
  const pick = id => { if (ref.current.escaped) return; SFX.click(); setHintOpen(false); rt.update(st => { st.msg = selMsg(st); rt.openView(st, id); }); };
  const close = () => { SFX.click(); rt.update(st => rt.closeView(st)); };
  const selItem = id => {
    SFX.click();
    const cur = validSel(ref.current);
    const combo = cur && cur !== id && ((P.items[cur].combine || []).find(x => x.with === id) || ((P.items[id].combine || []).find(x => x.with === cur)));
    if (combo) { rt.act(combo.run, {a: cur, b: id}); return; }
    rt.update(st => { if (validSel(st) === id) { st.sel = null; st.msg = K.text(T.deselected, K.scope(rt.ctx(st), {name: P.items[id].name})); } else { st.sel = id; st.msg = selMsg(st); } });
  };
  const goals = P.goals;
  const goal = goals.find(g => !K.cond(g.done, c)) || goals[goals.length - 1];
  const nh = goal ? (s.hintSteps[goal.id] || 0) : 0, total = goal ? goal.hints.length : 0;
  const reveal = () => { if (!goal || nh >= total) return; SFX.click(); rt.update(st => { st.hintSteps[goal.id] = nh + 1; st.hints++; }); };
  const mute = () => { au(); rt.update(st => { st.muted = !st.muted; remember(m => { m.muted = st.muted; }); }); };
  const squaresOf = st => goals.map(g => { const n = st.hintSteps[g.id] || 0; return !n ? '🟩' : n < g.hints.length ? '🟨' : '🟥'; }).join('');
  // results saved before squares were kept: no hints means every step was green; otherwise they are unknown
  const shareOf = r => {
    const R = P.results, squares = r.squares || (r.hints ? '' : goals.map(() => '🟩').join(''));
    const badge = (R.badges.find(b => b.maxHints === undefined || r.hints <= b.maxHints) || {}).label || '';
    const sc = K.scope(c, {time: fmt(r.time), hints: r.hints, num: P.num, brand: 'The Daily Room', title: P.title, badge, squares, url: `${location.origin}${location.pathname}#day-${P.number}`});
    return {sc, badge, squares, text: K.text(R.share, sc).replace(/\n\s*\n/g, '\n')};
  };
  const shareText = async text => {
    if (navigator.share && matchMedia('(pointer:coarse)').matches) { try { await navigator.share({text}); return; } catch (e) { if (e.name === 'AbortError') return; } }
    try { await navigator.clipboard.writeText(text); setCp('copied'); } catch (e) { setCp('copyBlocked'); }
  };
  useEffect(() => {
    if (s.screen === 'results') remember(m => { m.solved[P.number] = m.solved[P.number] || {time: s.endedAt - s.startedAt, hints: s.hints, squares: squaresOf(s)}; });
  }, [s.screen]);
  const kicker = K.text(P.intro.kicker || T.brand, c), numLine = `${T.brand} #${P.num}`;

  if (s.screen === 'intro') {
    const story = P.story.intro || [];
    const pv = P.wallIndex[P.intro.preview] ?? 0, done = memory().solved[P.number];
    return h('div', {className: 'intro'}, h(Defs, {P}), h('div', {className: 'iw'},
      h('div', {className: 'prev'}, h(Room, {P, s: fresh(P), rt, live: false, wallIdx: pv})),
      h('div', null,
        h('p', {className: 'mark'}, kicker),
        h('p', {className: 'chal'}, [K.text(T.challenge, K.scope(c, {num: P.num})), niceDate(P.date)].filter(Boolean).join(' · ')),
        h('h1', null, P.title),
        h('div', {className: 'story'}, story.map((p, i) => h('p', {key: i}, inline(K.text(p, c))))),
        h('button', {className: 'main go', onClick: start}, T.enter),
        done ? h('p', {className: 'small'}, K.text(T.solved, K.scope(c, {time: fmt(done.time), hints: done.hints}))) : P.intro.help ? h('p', {className: 'small'}, K.text(P.intro.help, c)) : null,
        done && cp === 'copyBlocked' ? h('pre', {className: 'share'}, shareOf(done).text) : null,
        done ? h('button', {className: 'tb shareBtn', onClick: () => shareText(shareOf(done).text)}, T.shareResult) : null,
        done && cp ? h('p', {className: 'small', 'aria-live': 'polite'}, T[cp]) : null,
        h('nav', {className: 'links'}, P.number !== DAYS[0].n ? h('a', {href: '#'}, T.latest) : null, h('a', {href: '#past'}, T.past)))));
  }

  if (s.screen === 'results') {
    const t = fmt(s.endedAt - s.startedAt), hn = s.hints, R = P.results;
    const {sc: rc2, badge, squares, text} = shareOf({time: s.endedAt - s.startedAt, hints: hn, squares: squaresOf(s)});
    const share = () => shareText(text);
    const bg = R.background;
    return h('div', {className: 'res'}, h(Defs, {P}),
      bg ? h('svg', {className: 'resbg', viewBox: bg.viewBox, preserveAspectRatio: bg.fit === 'meet' ? 'xMidYMid meet' : 'xMidYMid slice', 'aria-hidden': true},
        h('g', PEN(P), drawList(bg.g, c, {}, 'res', {P, rt, s}))) : null,
      h('div', {className: 'card'},
        h('p', {className: 'kick'}, `${numLine} · ${P.title.toUpperCase()}`),
        h('h1', null, K.text(R.title || T.escaped, rc2)),
        h('p', {className: 'ach'}, badge),
        P.story.outro ? h('p', {className: 'outro'}, inline(K.text(P.story.outro, rc2))) : null,
        h('div', {className: 'stats'}, h('div', null, h('b', null, t), h('span', null, T.time)), h('div', null, h('b', null, hn), h('span', null, T.hintsUsed))),
        h('p', {className: 'squares', role: 'img', 'aria-label': T.steps, title: T.steps}, squares),
        R.note ? h('p', {className: 'small'}, K.text(R.note, rc2)) : null,
        cp === 'copyBlocked' ? h('pre', {className: 'share'}, text) : null,
        h('button', {className: 'main', onClick: share}, T.share),
        h('p', {className: 'small', 'aria-live': 'polite'}, cp && T[cp]),
        h('nav', {className: 'links'}, h('button', {className: 'link', onClick: start}, T.replay), P.number !== DAYS[0].n ? h('a', {href: '#'}, T.latest) : null, h('a', {href: '#past'}, T.past))));
  }

  const v = s.view && P.views[s.view];
  const item = sel && P.items[sel];
  return h('div', {className: 'app'}, h(Defs, {P}),
    h('header', null,
      h('div', {className: 'ttl'}, h('b', null, numLine), h('span', null, P.title.toUpperCase())),
      h('div', {className: 'tools'},
        h(Timer, {a: s.startedAt, b: s.endedAt, label: T.timer}),
        h('button', {className: 'tb', 'aria-label': s.muted ? T.soundOn : T.soundOff, 'aria-pressed': s.muted, onClick: mute}, h(Spk, {off: s.muted})),
        rc ? h('span', {className: 'rc'}, T.restartQ + ' ', h('button', {className: 'tb', onClick: start}, T.yes), h('button', {className: 'tb', onClick: () => setRc(false)}, T.no))
          : h('button', {className: 'tb', 'aria-label': T.restart, onClick: () => setRc(true)}, h('span', {className: 'wide'}, T.restart), h('svg', {className: 'thin', width: 22, height: 22, viewBox: '0 0 24 24', 'aria-hidden': true}, h('path', {d: 'M19 12a7 7 0 1 1-2.1-5M19 3v5h-5', fill: 'none', stroke: 'currentColor', strokeWidth: 2.2, strokeLinecap: 'round', strokeLinejoin: 'round'}))))),
    h('main', null,
      h('div', {className: 'scr', ref: scr}, h(Room, {P, s, rt, live: true, onPick: pick})),
      h('div', {className: 'wn', 'aria-live': 'polite'}, (P.walls[s.wall].name || '') + ' ', P.walls.length > 1 ? P.walls.map((_, i) => h('i', {key: i, className: i === s.wall ? 'on' : ''})) : null),
      !s.escaped && P.walls.length > 1 ? h(Fragment, null,
        h('button', {className: 'nav l', 'aria-label': T.turnLeft, onClick: () => turnWall(-1)}, h(Side, {left: true})),
        h('button', {className: 'nav r', 'aria-label': T.turnRight, onClick: () => turnWall(1)}, h(Side, {left: false}))) : null,
      s.banner ? h('div', {className: 'banner'}, h('h2', null, s.banner)) : null,
      v ? h('section', {className: 'view', 'aria-label': K.text(v.title, c)},
        h('div', {className: 'vbar'}, h('button', {className: 'tb', onClick: close, disabled: s.escaped || undefined}, T.back), h('h2', null, K.text(v.title, c))),
        h('div', {className: 'vbody'}, (v.body || []).map((b, i) => h(Block, {key: i, b, P, s, rt, path: 'v:' + s.view + ':' + i}))),
        h('p', {className: 'cap' + (s.fbOk ? ' ok' : ''), 'aria-live': 'polite'}, s.fb || K.text(v.caption, c))) : null),
    h('footer', null,
      h('div', {className: 'inv', 'aria-label': T.inventory},
        [...Array(Math.max(P.ui.slots ?? 4, inv.length)).keys()].map(i => {
          const id = inv[i];
          if (!id) return h('div', {key: 'e' + i, className: 'slot', 'aria-hidden': true});
          const it = P.items[id], n = s.inv[id];
          return h('button', {key: id, className: 'slot full' + (sel === id ? ' sel' : ''), 'aria-pressed': sel === id, 'aria-label': it.name + (it.stack ? `, ${n}` : ''), title: it.name, onClick: () => selItem(id)},
            h('span', {className: 'pop'}, h(ItemIcon, {P, id})), n > 1 ? h('span', {className: 'cnt'}, '×' + n) : null);
        })),
      h('p', {className: 'msg', 'aria-live': 'polite'}, s.msg, item && item.view ? h('button', {className: 'tb', onClick: () => pick(item.view)}, T.inspect) : null),
      h('div', {className: 'hintw'},
        h('button', {className: 'tb', 'aria-expanded': hintOpen, onClick: () => { SFX.click(); setHintOpen(!hintOpen); }}, T.hint + (s.hints ? K.text(T.hintCount, c) : '')),
        hintOpen ? h('div', {className: 'pop2', role: 'dialog', 'aria-label': T.hints},
          h('p', {className: 'ph'}, T.hintsTitle),
          nh ? h('ol', null, goal.hints.slice(0, nh).map(t => h('li', {key: t}, K.text(t, c)))) : h('p', {className: 'small'}, T.hintsNone),
          goal && nh < total ? h('button', {className: 'main', onClick: reveal}, K.text(T.reveal, K.scope(c, {n: nh + 1, total}))) : h('p', {className: 'small'}, T.hintsDone),
          h('button', {className: 'tb', onClick: () => setHintOpen(false)}, T.close)) : null)));
}

/* ---------------------------------------------------------------- past rooms */
const HOUSE = {title: 'The Daily Room', walls: [{id: 'g', g: []}], views: {}, theme: {googleFonts: 'family=IM+Fell+English:ital@0;1&family=IM+Fell+English+SC'}};
const NOTHING = {get: n => K.CONSTS[n], count: () => 0, seen: () => false};
function Door({P, door = {}, open}) {
  const id = P.symbols[door.prop] ? door.prop : 'panelDoor', [w, hh] = P.__props[id].size, loc = {...P.symbols[id].params, ...door.with, open};
  return h('svg', {viewBox: `${-w / 2 - 4} ${-hh - 4} ${w + 8} ${hh + 6}`, 'aria-hidden': true}, h('g', PEN(P), drawList(P.symbols[id].g, K.scope(NOTHING, loc), loc, 's:' + id, {P})));
}
const PAGE = 10, PAGE_KEY = 'the-daily-room-page';
// #past opens the page last looked at in this tab; #past-N is a given page
const lastPage = () => { try { return +sessionStorage.getItem(PAGE_KEY) || 1; } catch (e) { return 1; } };
function Past({page}) {
  const P = useRef(null), solved = memory().solved;
  const pages = Math.ceil(DAYS.length / PAGE), pg = Math.min(Math.max(page || 1, 1), pages), from = (pg - 1) * PAGE;
  const go = n => '#past-' + n;
  try { sessionStorage.setItem(PAGE_KEY, pg); } catch (e) {}
  // if the reader was at the bottom, the next page opens at the bottom too, next to Older
  const box = useRef(null), atEnd = useRef(false);
  useLayoutEffect(() => { const e = box.current; if (e && atEnd.current) e.scrollTop = e.scrollHeight; }, [pg]);
  const onScroll = e => { const t = e.currentTarget; atEnd.current = t.scrollTop >= t.scrollHeight - t.clientHeight - 4; };
  const pager = pages > 1 ? h('nav', {className: 'pager', 'aria-label': 'Pages'},
    pg > 1 ? h('a', {className: 'tb', href: go(pg - 1)}, '← Newer') : h('span'),
    h('span', null, `Page ${pg} of ${pages}`),
    pg < pages ? h('a', {className: 'tb', href: go(pg + 1)}, 'Older →') : h('span')) : null;
  if (!P.current) P.current = prepare(HOUSE);
  return h('div', {className: 'past', ref: box, onScroll}, h(Defs, {P: P.current}),
    h('header', null, h('div', null, h('a', {className: 'mark', href: '#'}, 'THE DAILY ROOM'), h('h1', null, 'Past rooms')), h('a', {className: 'main', href: '#'}, 'LATEST ROOM')),
    h('ol', null, DAYS.slice(from, from + PAGE).map((d, j) => { const r = solved[d.n], i = from + j; return h('li', {key: d.n}, h('a', {href: '#day-' + d.n},
      h(Door, {P: P.current, door: d.door, open: !!r}),
      h('span', {className: 'plate'}, h('b', null, `#${d.n} ${d.title}`), h('span', null, niceDate(d.date) + (i ? '' : ' · latest')), h('span', null, r ? `Escaped in ${fmt(r.time)}` : 'Not escaped yet')))); })), pager);
}

/* ---------------------------------------------------------------- the page: #day-N, #past, or the latest day */
function route() {
  const pm = location.hash.match(/^#past(?:-(\d+))?$/);
  if (pm) return {past: true, page: pm[1] ? +pm[1] : lastPage()};
  const m = location.hash.match(/^#day-0*(\d+)$/);
  return {day: (m && DAYS.find(d => d.n === +m[1])) || DAYS[0]};
}
function App() {
  const [r, setR] = useState(route);
  const [P, setP] = useState(null);
  const [err, setErr] = useState(false);
  const rNow = useRef(r); rNow.current = r;
  // moving between pages of Past rooms keeps the same screen, so the scroll position stays where it was
  useEffect(() => { const f = () => { const nr = route(); if (!(rNow.current.past && nr.past)) setP(null); setErr(false); setR(nr); }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  useEffect(() => {
    let here = true;
    startAmb('none');
    (async () => {
      const [raw] = await Promise.all([r.past ? HOUSE : getJSON(r.day.file), loadLib()]);
      if (!here) return;
      const p = prepare(raw); applyTheme(p); setP(p);
      document.title = r.past ? 'Past rooms · The Daily Room' : `#${p.num} ${p.title} · The Daily Room`;
    })().catch(e => { console.error(e); if (here) setErr(true); });
    return () => { here = false; };
  }, [r]);
  if (err) return h('div', {className: 'boot'}, h('p', null, 'This room would not open. Check your connection.'), h('button', {className: 'main', onClick: () => location.reload()}, 'TRY AGAIN'));
  if (!P) return h('p', {className: 'boot'}, 'Opening the room…');
  return r.past ? h(Past, {page: r.page}) : h(Game, {key: r.day.n, P});
}

/* ---------------------------------------------------------------- prop gallery */
const ANCHOR_BOX = (p, pad) => {
  const [w, hh] = p.size || [100, 100];
  const a = p.anchor || 'floor';
  if (a === 'room' || a === 'scene') return [-pad, -pad, w + 2 * pad, hh + 2 * pad];
  const y0 = a === 'floor' || a === 'table' ? -hh : a === 'ceiling' ? 0 : -hh / 2;
  return [-w / 2 - pad, y0 - pad, w + 2 * pad, hh + 2 * pad];
};
function PropCard({id, p, P, bounds, big}) {
  const variants = p.variants && p.variants.length ? p.variants : [{}];
  const [bx, by, bw, bh] = ANCHOR_BOX(p, Math.max(12, (p.size ? Math.max(...p.size) : 100) * .08));
  const c0 = {get: n => K.CONSTS[n], count: () => 0, seen: () => false};
  const params = p.params || {};
  return h('article', {className: 'pcard' + (big ? ' big' : '')},
    h('div', {className: 'pvars'}, variants.map((v, i) => {
      const loc = {...params, ...v};
      return h('figure', {key: i},
        h('svg', {viewBox: `${bx} ${by} ${bw} ${bh}`, role: 'img', 'aria-label': `${p.name || id}${Object.keys(v).length ? ' (' + JSON.stringify(v) + ')' : ''}`},
          bounds ? h('rect', {x: ANCHOR_BOX(p, 0)[0], y: ANCHOR_BOX(p, 0)[1], width: p.size[0], height: p.size[1], fill: 'none', stroke: '#ff2a6d', strokeWidth: 1, strokeDasharray: '4 3'}) : null,
          bounds ? h('circle', {r: 3, fill: '#ff2a6d'}) : null,
          h('g', PEN(P), drawList(P.symbols[id].g, K.scope(c0, loc), loc, 's:' + id, {P}))),
        Object.keys(v).length ? h('figcaption', null, Object.entries(v).map(([k, x]) => `${k}: ${JSON.stringify(x)}`).join(', ')) : null);
    })),
    h('h3', null, p.name || id, ' ', h('code', null, id)),
    h('p', {className: 'small'}, [p.category, p.anchor, p.size && p.size.join('×'), p.count ? `${p.count} symbols` : null].filter(Boolean).join(' · ')),
    p.desc ? h('p', {className: 'pdesc'}, p.desc) : null,
    Object.keys(params).length ? h('p', {className: 'pparams'}, Object.entries(params).map(([k, d]) => h('span', {key: k}, h('b', null, k), '=' + JSON.stringify(d) + ((p.paramDocs && p.paramDocs[k]) ? ' ' + p.paramDocs[k] : '')))) : null,
    p.tags ? h('p', {className: 'ptags'}, p.tags.map(t => h('span', {key: t}, t))) : null);
}
function Gallery() {
  const qs = new URLSearchParams(location.search);
  const P = prepare({title: 'Props', walls: [{id: 'g', g: []}], views: {}});
  const all = Object.entries(P.__props || {});
  const cats = [...new Set(all.map(([, p]) => p.category))];
  const [cat, setCat] = useState(qs.get('cat') || (location.hash.startsWith('#cat-') ? location.hash.slice(5) : ''));
  const [q, setQ] = useState('');
  const [bounds, setBounds] = useState(qs.has('bounds'));
  const from = +(qs.get('from') || 0), n = +(qs.get('n') || 0);
  let list = all.filter(([id, p]) => (!cat || p.category === cat) && (!q || (id + ' ' + (p.name || '') + ' ' + (p.tags || []).join(' ')).toLowerCase().includes(q.toLowerCase())));
  if (n) list = list.slice(from, from + n);
  applyTheme(P);
  return h('div', {className: 'gal' + (qs.has('sheet') ? ' sheet' : '')}, h(Defs, {P}),
    qs.has('sheet') ? null : h('header', {className: 'ghead'},
      h('h1', null, 'Prop library'), h('p', {className: 'small'}, `${all.length} props in ${cats.length} categories. Use any of them in a puzzle with {"use": "id"} or as an object's "prop".`),
      h('div', {className: 'gctl'},
        h('input', {type: 'search', id: 'gq', placeholder: 'Search props, e.g. lamp, lock, brass', value: q, onChange: e => setQ(e.target.value), 'aria-label': 'Search props'}),
        h('label', {className: 'small'}, h('input', {type: 'checkbox', checked: bounds, onChange: e => setBounds(e.target.checked)}), ' Show bounds and anchor')),
      h('nav', {className: 'gcats'}, h('button', {className: 'tb' + (!cat ? ' on' : ''), onClick: () => setCat('')}, `All ${all.length}`),
        cats.map(c => h('button', {key: c, className: 'tb' + (cat === c ? ' on' : ''), onClick: () => setCat(c)}, `${c} ${all.filter(([, p]) => p.category === c).length}`)))),
    h('div', {className: 'ggrid'}, list.map(([id, p]) => h(PropCard, {key: id, id, p, P, bounds, big: qs.has('sheet')}))),
    !list.length ? h('p', {className: 'small'}, 'No props match.') : null);
}

/* ---------------------------------------------------------------- boot */
const at = ReactDOM.createRoot(document.getElementById('root'));
if (SITE.mode === 'gallery') loadLib().then(() => at.render(h(Gallery))); else at.render(h(App));
}
