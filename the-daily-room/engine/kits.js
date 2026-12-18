/* The Daily Room: object kits.
 * A puzzle's "objects" list places library props in the room and gives them behaviour.
 * expand(P) turns each object into ordinary puzzle parts (state, wall drawing, hotspot,
 * close-up view, actions, rules, goals), so the rest of the engine needs nothing new. */
(function (root) {
'use strict';
const q = s => "'" + String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'") + "'";
// text with {expressions} in it, as one expression: "It is {on?'on':'off'}." -> ('It is '+str(on?'on':'off')+'.')
const tq = s => '(' + String(s).split(/\{([^{}]*)\}/).map((t, i) => i % 2 ? `str(${t})` : q(t)).join('+') + ')';
const listOf = a => a.length > 1 ? a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1] : a[0];
const arr = x => x === undefined || x === null ? [] : Array.isArray(x) ? x : [x];
const digitsOf = a => Array.isArray(a) ? a.map(Number) : String(a).split('').map(Number);
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
const toMin = t => { if (typeof t === 'number') return t; const [hh, mm] = String(t).split(':').map(Number); return ((hh % 12) * 60 + (mm || 0)); };
// "Box of matches" -> "the box of matches"; "Gran's key" stays as it is
const the = (name, n) => { const own = /^(\S+ ){0,2}\S+'s\b/.test(name), x = own ? name : name[0].toLowerCase() + name.slice(1); return n > 1 ? `${n} × ${x}` : own || /^(the|an?|your|my|some) /i.test(x) ? x : 'the ' + x; };
const KITS = ['scenery', 'pickup', 'clue', 'container', 'exit', 'socket', 'switch'];
const LOCKS = ['none', 'key', 'code', 'letters', 'symbols', 'keypad', 'time', 'dial', 'slider', 'switches', 'tiles', 'rotate', 'hold', 'items', 'condition'];
const SFX_OK = {none: 'creak', key: 'unlock', code: 'unlock', letters: 'unlock', symbols: 'creak', keypad: 'solve', time: 'solve', dial: 'unlock', slider: 'chime', switches: 'solve', tiles: 'solve', rotate: 'solve', hold: 'clunk', items: 'solve', condition: 'chime'};
const BUTTON = {none: 'OPEN', code: 'TRY', letters: 'TRY', symbols: 'TRY', time: 'SET', keypad: 'ENTER'};

function expand(P0) {
  const objs = P0.objects;
  if (!Array.isArray(objs) || !objs.length) return P0;
  const props = P0.__props || {};
  const P = {...P0, state: {...(P0.state || {})}, walls: (P0.walls || []).map(w => ({...w, g: [...(w.g || [])]})),
    views: {...(P0.views || {})}, actions: {...(P0.actions || {})}, items: {...(P0.items || {})}, rules: [...(P0.rules || [])]};
  const errs = [], warns = [];
  const E = (o, m) => errs.push(`objects(${o && o.id || '?'}): ${m}`);
  const propOf = name => props[name] || (P.symbols && P.symbols[name] && {params: P.symbols[name].params || {}, size: [100, 100], anchor: 'floor', name});

  // items: "fuse": "Fuse" or {name, prop, with}; an item whose id is a prop id gets that prop as its icon
  const itemName = id => (P.items[id] && P.items[id].name) || (props[id] && props[id].name) || id;
  const ensureItem = id => {
    if (typeof id !== 'string') return;
    let x = P.items[id];
    if (x === undefined) { if (props[id]) x = {}; else { return; } }
    x = typeof x === 'string' ? {name: x} : {...x};
    if (!x.prop && props[id] && !x.icon) x.prop = id;
    if (!x.name) x.name = (props[x.prop] && props[x.prop].name) || id;
    if (x.prop && !x.icon) {
      const pp = props[x.prop];
      if (!pp) errs.push(`items.${id}: no prop "${x.prop}"`);
      else { const [w, h] = pp.size, pad = Math.max(w, h) * .08 + 2; x.icon = {viewBox: `${-w / 2 - pad} ${-h / 2 - pad} ${w + 2 * pad} ${h + 2 * pad}`, sw: Math.max(2, Math.max(w, h) / 26), g: [{use: x.prop, with: x.with || {}}]}; }
    }
    if (x.stack === undefined && x.count) x.stack = true;
    P.items[id] = x;
  };
  Object.keys(P.items).forEach(ensureItem);

  const goalsById = {};
  const placed = [], artOf = {}; // what stands where: a close-up of a thing on a table shows the table, and the table's shows the thing
  objs.forEach((o, idx) => {
    if (!o || typeof o !== 'object') return E(o, 'each object is an object');
    const id = o.id;
    if (!id || !/^[A-Za-z_][A-Za-z0-9_]*$/.test(id)) return E(o, `needs an "id" made of letters, digits and _ (got ${JSON.stringify(id)})`);
    const S = n => `${id}_${n}`;
    const pp = propOf(o.prop);
    if (!pp) return E(o, `no prop "${o.prop}" in the library or symbols`);
    const wall = P.walls.find(w => w.id === o.wall);
    if (!wall) return E(o, `no wall "${o.wall}"`);
    if (!Array.isArray(o.at) || o.at.length !== 2) return E(o, '"at" must be [x, y]');
    const lockRaw = o.lock !== undefined ? o.lock : o.needs ? {type: 'items', needs: o.needs} : undefined;
    const lock = lockRaw === undefined ? null : typeof lockRaw === 'string' ? {type: lockRaw} : {...lockRaw};
    let kit = o.kit || (o.exit ? 'exit' : o.item ? 'pickup' : lock && lock.type === 'items' && !o.contains ? 'socket' : lock || o.contains ? 'container' : o.note ? 'clue' : o.toggle ? 'switch' : 'scenery');
    if (!KITS.includes(kit)) return E(o, `unknown kit "${kit}" (one of ${KITS.join(', ')})`);
    const L = lock || ((kit === 'container' || kit === 'exit') ? {type: 'none'} : kit === 'socket' ? {type: 'items', needs: o.needs || []} : null);
    if (L && !LOCKS.includes(L.type)) return E(o, `unknown lock type "${L.type}" (one of ${LOCKS.join(', ')})`);
    const T = {look: '', blocked: 'Nothing happens yet.', wrong: 'Nothing happens.', opened: kit === 'exit' ? 'The way out is open.' : 'It opens.', empty: 'Nothing else inside.', ...(o.text || {})};
    const params = pp.params || {};
    const scale = o.scale ?? 1;
    const [w, h] = (o.size || pp.size || [100, 100]).map(v => v * scale);
    const anchor = pp.anchor || 'floor';
    const [x, y] = o.at;
    const bx = anchor === 'room' || anchor === 'scene' ? x : x - w / 2;
    const by = anchor === 'floor' || anchor === 'table' ? y - h : anchor === 'ceiling' || anchor === 'room' || anchor === 'scene' ? y : y - h / 2;
    const box = [Math.round(bx), Math.round(by), Math.round(w), Math.round(h)];
    const cx = bx + w / 2, cy = by + h / 2;
    const label = o.label || pp.name || id;
    const req = o.requires ? `(${o.requires})` : 'true';
    const contents = Array.isArray(o.contains) ? o.contains.map(i => [i, 1]) : o.contains && typeof o.contains === 'object' ? Object.entries(o.contains) : o.contains ? [[o.contains, 1]] : [];
    contents.forEach(([i]) => { ensureItem(i); if (!P.items[i]) E(o, `contains "${i}", which is neither an item nor a prop`); });

    // ---- state and the prop's bound parameters
    const bind = {};
    const hasP = k => Object.prototype.hasOwnProperty.call(params, k);
    const OPEN = S('open'), TAKEN = S('taken'), V = S('v');
    if (L) { P.state[OPEN] = false; if (hasP('open')) bind.open = '=' + OPEN; }
    if (contents.length || kit === 'pickup') { P.state[TAKEN] = false; if (hasP('empty') && kit !== 'pickup') bind.empty = '=' + TAKEN; }
    if (kit === 'socket' && hasP('on')) bind.on = '=' + OPEN;
    if (kit === 'switch') { P.state[S('on')] = !!o.on; for (const k of ['on', 'lit']) if (hasP(k)) bind[k] = '=' + S('on'); }
    // lock value and how the prop shows it
    let answerExpr = 'true', widget = null, auto = false, symbolSet = null;
    if (L) {
      const t = L.type;
      if (L.symbol) { symbolSet = props[L.symbol] || (P.symbols && P.symbols[L.symbol] && {count: L.count, names: L.names, size: [52, 40]}); if (!symbolSet) E(o, `lock symbol set "${L.symbol}" not found`); if (hasP('symbol')) bind.symbol = L.symbol; }
      const count = L.count || (symbolSet && symbolSet.count);
      if (t === 'code' || t === 'letters' || t === 'symbols') {
        const ans = t === 'code' ? digitsOf(L.answer) : t === 'letters' ? String(L.answer).toUpperCase().split('').map(ch => LETTERS.indexOf(ch)) : arr(L.answer).map(Number);
        if (!ans.length || ans.some(n => !(n >= 0))) E(o, `lock.answer is missing or not valid for a ${t} lock`);
        P.state[V] = L.start !== undefined ? (t === 'letters' ? String(L.start).toUpperCase().split('').map(ch => LETTERS.indexOf(ch)) : digitsOf(L.start)) : ans.map(() => 0);
        answerExpr = `${V}==${JSON.stringify(ans)}`;
        if (hasP('value')) bind.value = '=' + V;
        if (hasP('targets')) bind.targets = ans;
        const sv = symbolSet && symbolSet.size ? symbolSet.size : [52, 40];
        widget = {type: 'dials', var: V, values: t === 'code' ? 10 : t === 'letters' ? LETTERS : (count || 6), look: L.look || (kit === 'exit' ? 'lock' : undefined),
          ...(t === 'symbols' ? {symbol: [{use: L.symbol, with: {k: '=v'}}], symbolViewBox: `${-sv[0] / 2 - 4} ${-sv[1] / 2 - 4} ${sv[0] + 8} ${sv[1] + 8}`, names: (symbolSet && symbolSet.names) || undefined,
            aria: {up: `${label} dial {n} up`, down: `${label} dial {n} down`, shows: `${label} dial {n} shows {label}`}} : {}),
          ...(L.aria ? {aria: L.aria} : {}), submit: {label: L.button || BUTTON[t], onClick: S('_try')}};
        if (kit === 'exit' && !L.look) { widget.look = 'lock'; widget.bolt = OPEN; }
      } else if (t === 'keypad') {
        const keys = L.symbol ? [...Array(count || 6).keys()].map(i => ({value: i, label: (symbolSet.names || [])[i] || String(i), aria: (symbolSet.names || [])[i], symbol: [{use: L.symbol, with: {k: i}}]}))
          : L.keys ? L.keys : '1 2 3 4 5 6 7 8 9 0'.split(' ');
        const ans = L.symbol ? arr(L.answer).map(Number) : (Array.isArray(L.answer) ? L.answer.map(String) : String(L.answer).split(''));
        P.state[V] = [];
        if (hasP('slots')) bind.slots = ans.length;
        answerExpr = `${V}==${JSON.stringify(ans)}`;
        if (hasP('value')) bind.value = '=' + V;
        const sv = symbolSet && symbolSet.size ? symbolSet.size : [40, 40];
        widget = {type: 'keypad', var: V, keys, length: ans.length, auto: true, cols: L.cols || 3, look: L.look, onSubmit: S('_try'),
          ...(L.symbol ? {symbolViewBox: `${-sv[0] / 2 - 2} ${-sv[1] / 2 - 2} ${sv[0] + 4} ${sv[1] + 4}`} : {})};
      } else if (t === 'time') {
        const ans = toMin(L.answer);
        P.state[V] = L.start !== undefined ? toMin(L.start) : 0;
        answerExpr = `mod(${V},720)==${ans}`;
        if (hasP('value')) bind.value = '=' + V;
        widget = [{type: 'stepper', rows: [
          {label: L.hourLabel || 'Hour hand', var: V, step: 60, aria: ['Move hour hand back', 'Move hour hand forward']},
          {label: L.minuteLabel || 'Minute hand', var: V, step: L.step || 5, aria: ['Move minute hand back', 'Move minute hand forward']}]},
          {type: 'text', style: 'cap', text: `Set to {clock(${V})}`},
          {type: 'button', label: L.button || BUTTON.time, onClick: S('_try')}];
      } else if (t === 'dial') {
        P.state[V] = L.start || 0;
        answerExpr = `mod(${V},360)==${((+L.answer % 360) + 360) % 360}`;
        if (hasP('angle')) bind.angle = '=' + V;
        widget = {type: 'rotor', var: V, step: L.step || 30, label: L.label || `${label} dial`, show: L.show, onRelease: S('_auto'),
          ...(L.face ? {face: L.face} : {}), ...(L.dial ? {dial: L.dial} : {})};
        auto = true;
      } else if (t === 'slider') {
        P.state[V] = L.start ?? L.min ?? 0;
        answerExpr = `${V}==${+L.answer}`;
        if (hasP('value')) bind.value = '=' + V;
        widget = {type: 'slider', var: V, min: L.min ?? 0, max: L.max ?? 10, step: L.step ?? 1, label: L.label || `${label} control`, show: L.show, marks: L.marks, onRelease: S('_auto')};
        auto = true;
      } else if (t === 'switches') {
        const ans = arr(L.answer).map(Number);
        P.state[V] = L.start ? arr(L.start).map(Number) : ans.map(() => 0);
        answerExpr = `${V}==${JSON.stringify(ans)}`;
        if (hasP('value')) bind.value = '=' + V;
        widget = {type: 'switches', var: V, look: L.look || 'lever', labels: L.labels, links: L.links, name: L.name || 'Lever', onChange: S('_auto')};
        auto = true;
      } else if (t === 'tiles') {
        const rows = L.rows || 2, cols = L.cols || 2, n = rows * cols, mode = L.mode || 'swap';
        const ans = L.answer ? arr(L.answer).map(Number) : [...Array(n).keys()];
        P.state[V] = L.start ? arr(L.start).map(Number) : [...ans].reverse();
        if (hasP('value')) bind.value = '=' + V;
        if (hasP('cols')) bind.cols = cols;
        if (hasP('gap') && L.empty !== undefined) bind.gap = L.empty;
        answerExpr = `${V}==${JSON.stringify(ans)}`;
        let cell = L.cell;
        if (!cell && L.symbol && symbolSet) { const m = Math.max(...(symbolSet.size || [52, 40])); cell = [{use: L.symbol, with: {k: '=v'}, at: [50, 50], scale: +(80 / m).toFixed(3)}]; }
        if (!cell) cell = [{text: '{v+1}', at: [50, 64], size: 40, font: 'serif'}];
        widget = {type: 'grid', var: V, rows, cols, mode, n: L.n, empty: L.empty, cell, cellViewBox: '0 0 100 100', aria: L.aria || `${label} tile {i+1}`, onChange: S('_auto')};
        auto = true;
      } else if (t === 'rotate') {
        P.state[V] = L.start || 0;
        answerExpr = `mod(${V},360)==${((+L.answer % 360) + 360) % 360}`;
        if (hasP('angle')) bind.angle = '=' + V;
        auto = true;
      } else if (t === 'hold') { answerExpr = 'true'; auto = true; }
      else if (t === 'key') { if (!L.item) E(o, 'a key lock needs "item"'); else { ensureItem(L.item); if (!P.items[L.item]) E(o, `key item "${L.item}" is neither an item nor a prop`); } }
      else if (t === 'items') {
        const needs = Array.isArray(L.needs) ? L.needs.reduce((m, i) => (m[i] = (m[i] || 0) + 1, m), {}) : {...(L.needs || {})};
        L.needsMap = needs;
        Object.keys(needs).forEach(i => { ensureItem(i); if (!P.items[i]) E(o, `needs "${i}", which is neither an item nor a prop`); P.state[S('got_' + i)] = 0; });
        P.state[S('filled')] = 0;
        if (hasP('filled')) bind.filled = '=' + S('filled');
        if (hasP('capacity')) bind.capacity = Object.values(needs).reduce((a, b) => a + +b, 0);
        if (!Object.keys(needs).length) E(o, 'a socket needs "needs": [items]');
      } else if (t === 'condition') { if (!L.when) E(o, 'a condition lock needs "when"'); }
    }
    // confirm: the player has to press a button, so a dial can't be swept until it clicks
    if (L && L.confirm && ['dial', 'slider', 'switches', 'tiles'].includes(L.type)) {
      const {onRelease, onChange, ...quiet} = widget;
      auto = false; widget = [quiet, {type: 'button', label: L.confirm === true ? 'TRY' : L.confirm, onClick: S('_try')}];
    }
    // only pass a value the prop can show: a list to a list parameter, a number to a number one
    if (bind.value && L && Array.isArray(params.value) !== Array.isArray(P.state[V])) delete bind.value;
    const withP = {...bind, ...(o.with || {})};
    for (const k of Object.keys(o.with || {})) if (!hasP(k)) warns.push(`objects(${id}): prop "${o.prop}" has no parameter "${k}"`);

    // ---- the drawing
    const node = {use: o.prop, at: [x, y], with: withP};
    if (scale !== 1) node.scale = scale;
    if (o.flip) node.scale = [-scale, scale];
    if (L && L.type === 'rotate' && !hasP('angle')) { node.rotate = '=' + V; node.origin = [0, +(cy - y).toFixed(1)]; }
    else if (o.rotate !== undefined) node.rotate = o.rotate;
    const vis = [o.when ? `(${o.when})` : null, kit === 'pickup' ? `!${TAKEN}` : null].filter(Boolean).join(' && ');
    if (vis) node.when = vis;
    const inside = pp.slots && pp.slots.inside;
    const contentNodes = contents.length && inside ? contents.map(([it], i) => {
      const ip = P.items[it] && P.items[it].prop && props[P.items[it].prop];
      if (!ip) return null;
      const s = +(Math.min(1, 46 / Math.max(...ip.size)) * scale).toFixed(3);
      const off = (i - (contents.length - 1) / 2) * 34 * scale;
      return {use: P.items[it].prop, with: P.items[it].with || {}, at: [+(x + inside[0] * scale + off).toFixed(1), +(y + inside[1] * scale).toFixed(1)], scale: s, when: `${OPEN} && !${TAKEN}` + (o.when ? ` && (${o.when})` : '')};
    }).filter(Boolean) : [];
    const under = anchor === 'table' ? placed.filter(p => p.wall === o.wall && p.box[0] <= x && x <= p.box[0] + p.box[2] && p.box[1] - 6 <= y && y <= p.box[1] + p.box[3]) : [];
    under.forEach(p => p.above.push(node));
    const above = [];
    placed.push({wall: o.wall, box, node, above});
    const tip = [Math.round(cx), Math.max(22, Math.round(by - 14))];
    const wallNode = {g: [node, ...contentNodes]};
    if (kit === 'pickup') wallNode.hot = {label, box, tip, onClick: S('_take')};
    else if (kit === 'switch') wallNode.hot = {label, box, tip, onClick: S('_toggle')};
    else if (kit !== 'scenery') wallNode.hot = {label, box, tip, open: id};
    if (vis) wallNode.when = vis; // the hotspot goes with the picture: nothing invisible can be clicked
    if (o.layer === 'back') wall.g.unshift(wallNode); else wall.g.push(wallNode);

    // ---- actions
    const success = [
      {sfx: (L && L.sfx) || SFX_OK[L ? L.type : 'none']}, {set: {[OPEN]: true}},
      {fb: {text: T.opened, ok: true}}, ...(T.say ? [{say: T.say}] : []),
      ...arr(o.onOpen),
      ...(kit === 'exit' ? [{escape: {wall: o.wall, ...(o.exit && typeof o.exit === 'object' ? o.exit : {})}}] : [])
    ];
    const blocked = [{if: `!${req}`, then: [{wrong: T.blocked}, {stop: true}]}];
    if (L) {
      const t = L.type;
      if (t === 'key') {
        P.actions[S('_use')] = [{guard: `!${OPEN}`}, ...blocked,
          {if: `selected==${q(L.item)}`, then: [...(L.consume === false ? [] : [{take: L.item}]), ...success],
            else: [{wrong: `{selected!=''?${tq(T.wrongItem || 'That is no use here.')}:has(${q(L.item)})?${tq(T.select || 'Choose something from your inventory first.')}:${tq(T.locked || T.look || 'It is locked.')}}`}]}];
      } else if (t === 'items') {
        const needs = L.needsMap, total = Object.values(needs).reduce((a, b) => a + +b, 0);
        const branches = Object.entries(needs).reduce((elseB, [it, n]) => [{if: `selected==${q(it)} && ${S('got_' + it)}<${n}`,
          then: [{take: it}, {inc: {[S('got_' + it)]: 1, [S('filled')]: 1}}, {sfx: L.pieceSfx || 'install'},
            {if: `${S('filled')}>=${total}`, then: success, else: [{fb: `{${S('filled')}} of ${total} in place.`}]}],
          else: elseB}], [{wrong: T.needs && !T.select && !T.wrongItem ? T.needs : `{selected=='' && (${Object.keys(needs).map(it => `has(${q(it)})`).join(' || ')})?${tq(T.select || 'Choose something from your inventory first.')}:selected!=''?${tq(T.wrongItem || T.needs || T.wrong || 'It needs something else.')}:${tq(T.needs || T.wrong || 'It needs something else.')}}`}]);
        P.actions[S('_use')] = [{guard: `!${OPEN}`}, ...blocked, ...branches];
      } else if (auto) {
        P.actions[S('_auto')] = [{guard: `!${OPEN}`}, {if: `${req} && ${answerExpr}`, then: success, ...(o.text && o.text.wrong && ['dial', 'slider', 'rotate'].includes(L.type) ? {else: [{fb: T.wrong}]} : {})}];
        if (L.type === 'hold') P.actions[S('_auto')] = [{guard: `!${OPEN}`}, ...blocked, ...success];
      } else if (t === 'condition') {
        P.rules.push({when: `(${L.when}) && !${OPEN}`, do: [{sfx: L.sfx || SFX_OK.condition}, {set: {[OPEN]: true}}, ...arr(o.onOpen), ...(kit === 'exit' ? [{escape: {wall: o.wall, ...(o.exit && typeof o.exit === 'object' ? o.exit : {})}}] : [])]});
      } else {
        P.actions[S('_try')] = [{guard: `!${OPEN}`}, ...blocked,
          {if: answerExpr, then: success, else: [{wrong: T.wrong}, ...(t === 'keypad' ? [{reset: V}] : []), ...(L.countWrong ? [{inc: {[L.countWrong]: 1}}] : [])]}];
      }
    }
    if (contents.length) {
      const names = contents.map(([i, n]) => (n > 1 ? `${n} × ` : '') + itemName(i));
      P.actions[S('_take')] = [{guard: (kit === 'pickup' ? '' : `${OPEN} && `) + `!${TAKEN}`}, {sfx: o.takeSfx || 'pick'}, {set: {[TAKEN]: true}},
        {give: Object.fromEntries(contents.map(([i, n]) => [i, n]))}, {fb: T.take || `You take ${listOf(contents.map(([i, n]) => the(itemName(i), n)))}.`},
        {say: T.added || `${listOf(names)} added to your inventory.`}, ...arr(o.onTake)];
    }
    if (kit === 'pickup') {
      const it = o.item;
      ensureItem(it);
      if (!P.items[it]) E(o, `pickup item "${it}" is neither an item nor a prop`);
      P.actions[S('_take')] = [{guard: vis}, ...(o.requires ? [{if: `!${req}`, then: [{say: T.blocked}, {stop: true}]}] : []),
        {sfx: o.takeSfx || 'pick'}, {set: {[TAKEN]: true}}, {give: {[it]: o.count || 1}}, {say: T.added || `${itemName(it)} added to your inventory.`}, ...arr(o.onTake)];
    }
    if (kit === 'switch') {
      P.actions[S('_toggle')] = [...(o.requires ? [{if: `!${req}`, then: [{say: T.blocked}, {stop: true}]}] : []),
        {sfx: o.sfx || 'switch'}, {toggle: S('on')}, ...(T.on || T.off ? [{say: `{${S('on')}?${q(T.on || '')}:${q(T.off || '')}}`}] : []), ...arr(o.onToggle)];
    }

    // ---- close-up view
    if (kit !== 'scenery' && kit !== 'pickup' && kit !== 'switch') {
      const pad = Math.max(w, h) * .08 + 12;
      const vb = o.viewBox || [box[0] - pad, box[1] - pad, box[2] + 2 * pad, box[3] + 2 * pad].map(n => Math.round(n)).join(' ');
      const closeNode = {...node, with: {...withP, ...((o.closeup && o.closeup.with) || {})}};
      delete closeNode.when;
      const art = [...under.map(p => p.node), closeNode, ...contentNodes.map(n => ({...n, when: `${OPEN} && !${TAKEN}`}))];
      artOf[id] = {art, at: under.length + 1, above};
      if (L && (L.type === 'key' || L.type === 'items')) {
        const its = L.type === 'key' ? [L.item] : Object.keys(L.needsMap || {});
        art.push({rect: box, exact: true, fill: 'transparent', stroke: 'none', onClick: S('_use'), label: L.target || (L.type === 'key' ? `Keyhole of the ${label.toLowerCase()}` : `Slots of the ${label.toLowerCase()}`), when: `!${OPEN}`});
        art.push({rect: box, exact: true, rx: 10, cls: 'ready', fill: 'none', stroke: 'lamp', sw: 3, when: `!${OPEN} && (${its.map(i => `selected==${q(i)}`).join(' || ')})`});
      }
      if (L && L.type === 'rotate') closeNode.drag = {mode: 'rotate', var: V, center: [+cx.toFixed(1), +cy.toFixed(1)], step: L.step || 90, onRelease: S('_auto')}, closeNode.label = L.label || `Turn the ${label.toLowerCase()}`;
      if (L && L.type === 'hold') art.push({rect: box, exact: true, fill: 'transparent', stroke: 'none', label: L.label || `Hold the ${label.toLowerCase()}`, hold: {ms: L.ms || 1500, sfx: L.holdSfx || 'ratchet', early: T.early || 'Not long enough. Keep holding.', onComplete: S('_auto')}, when: `!${OPEN}`});
      const body = [];
      if (o.note) body.push({type: 'note', ...o.note});
      if (!o.note || L) body.push({type: 'art', viewBox: vb, size: (o.closeup && o.closeup.size) || 'l', frame: 'zoom', backdrop: o.backdrop !== false, shake: true, label, g: art});
      const ctl = [];
      if (L && widget) arr(widget).forEach(wd => ctl.push({...wd, when: `!${OPEN} && ${req}`}));
      if (L && L.type === 'none') ctl.push({type: 'button', label: L.button || BUTTON.none, onClick: S('_try'), when: `!${OPEN}`});
      if (contents.length) {
        ctl.push({type: 'collect', when: `${OPEN} && !${TAKEN}`, label: listOf(contents.map(([i, n]) => (n > 1 ? `${n} × ` : '') + itemName(i))).toUpperCase(), onClick: S('_take')});
        ctl.push({type: 'text', when: `${OPEN} && ${TAKEN}`, text: T.empty});
      }
      if (ctl.length) body.push({type: 'controls', children: ctl});
      const look = T.look || '';
      P.views[id] = {title: o.title || label,
        caption: L ? `{!${req}?${tq(T.blocked)}:!${OPEN}?${tq(look)}:${contents.length ? `${TAKEN}?${tq(T.empty)}:''` : tq(T.after || '')}}` : (T.look || ''),
        body, ...(o.onLook ? {onOpen: arr(o.onLook)} : {})};
    }

    // ---- hints
    if (Array.isArray(o.hints) && o.hints.length) {
      const done = kit === 'pickup' || contents.length ? TAKEN : kit === 'switch' ? S('on') : L ? OPEN : `seen(${q(id)})`;
      goalsById[id] = {id, done: o.done || done, hints: o.hints};
    }
  });

  for (const a of Object.values(artOf)) a.art.splice(a.at, 0, ...a.above);

  // goals: {"object": "id"} entries take that object's hints; the rest follow in object order
  const used = new Set();
  const goals = [];
  for (const g of P0.goals || []) {
    if (g && g.object) { if (goalsById[g.object]) { goals.push(goalsById[g.object]); used.add(g.object); } else errs.push(`goals: no object "${g.object}" with hints`); }
    else goals.push(g);
  }
  for (const [oid, g] of Object.entries(goalsById)) if (!used.has(oid)) goals.push(g);
  P.goals = goals;
  P.__kitErrors = errs; P.__kitWarnings = warns;
  return P;
}
const api = {expand, KITS, LOCKS};
if (typeof module === 'object' && module.exports) module.exports = api; else root.DEKits = api;
})(typeof self !== 'undefined' ? self : this);
