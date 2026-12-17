# The Daily Room: how a day is written

A day's room is one JSON file in `days/`. The engine (`engine/`) draws it, runs it and scores it. The playstyle is fixed by the engine and is the same every day:

- turn between walls with the side arrows or ← →
- click a hotspot to open a close-up
- collect items into the inventory, select one, use it on something
- three hints per step, a timer, a results card with a share text and a badge

Everything else comes from the file: the story, the art, the colours and fonts, the objects, how they react, the puzzles, the hints and the sounds. The file is declarative, like Terraform: it says what exists and what happens, and the engine does the rest.

`days/002.json` is the one to copy: it uses only library props. `days/001.json` is hand-drawn and shows what the rest of the format can do.

---

## 0. The short way: objects (start here)

Most days need no drawing and almost no effect lists. Place **props from the library** as **objects**, and say what they do. The engine generates the state, hotspot, close-up, lock widget, answer check, contents, hints and sounds.

```jsonc
"room":  { "background": [ { "use": "studyRoom" } ] },          // a backdrop prop
"walls": [ { "id": "door", "name": "Door wall", "g": [] }, … ],
"objects": [
  { "id": "key",   "prop": "ironKey",  "wall": "door", "at": [260, 540], "kit": "pickup", "item": "ironKey" },
  { "id": "desk",  "prop": "writingDesk", "wall": "desk", "at": [300, 545],
    "lock": { "type": "key", "item": "ironKey" }, "contains": ["fuse"],
    "text": { "look": "The drawer has a small keyhole." },
    "hints": ["Something on the floor by the door.", "It's a key.", "Select the key, then click the drawer's keyhole."] },
  { "id": "chest", "prop": "seaChest", "wall": "chart", "at": [600, 545],
    "lock": { "type": "symbols", "symbol": "signalFlag", "answer": [2, 3, 0, 4] }, "contains": ["glassPrism"] },
  { "id": "panel", "prop": "fuseBox", "wall": "door", "at": [820, 260], "needs": { "fuse": 3 } },
  { "id": "exit",  "prop": "plankDoor", "wall": "door", "at": [460, 545], "kit": "exit",
    "requires": "panel_open", "lock": { "type": "code", "answer": "417" },
    "text": { "blocked": "No power to the lock." } }
]
```

### Object fields

| Field | Meaning |
|---|---|
| `id` | name, letters, digits and `_`. Its generated state is `<id>_open`, `<id>_taken`, `<id>_on`, `<id>_v` (the lock's current value), `<id>_filled` |
| `prop` | a library prop id (see the prop gallery) or one of your own symbols (then also give `size`) |
| `wall`, `at`, `scale`, `flip` | placement. `at` is the prop's anchor point: for floor props, the middle of the base on the floor line (y = 545) |
| `with` | prop settings: colours, text, subject, symbol set… State settings (`open`, `empty`, `on`, `value`, `angle`, `filled`) are filled in for you |
| `label` | hover and spoken name; defaults to the prop's name |
| `kit` | `scenery` (drawn only), `pickup`, `clue`, `container`, `exit`, `socket`, `switch`. Usually inferred: `item` gives pickup, `lock` or `contains` gives container, `needs` gives socket, `note` gives clue, `exit: true` gives exit |
| `lock` | how it opens (table below). A string is shorthand for `{ "type": … }` |
| `requires` | condition that must hold before the lock works (shows `text.blocked` until then), e.g. `"panel_open && lamp_on"` |
| `contains` | items given by COLLECT once open: `["fuse"]` or `{ "coin": 3 }`. Any item prop id works as an item. They're drawn inside the prop when it has a `slots.inside` point |
| `item`, `count` | for pickups: the item lying in the room |
| `note` | for clues: a paper note (§5b note block) |
| `when` | only exists while true (secret compartments, things revealed later) |
| `text` | `look` (caption while locked), `blocked`, `wrong`, `wrongItem` (a key lock was given something else), `opened`, `empty`, `select`, `needs`, `say`, `added`, `on`, `off` |
| `onOpen`, `onTake`, `onToggle`, `onLook` | extra effects (§7.1) |
| `hints` | three hints; they become a goal (done when the object is taken or open). Place it in `goals` with `{ "object": "id" }`, or leave it out and it follows object order |
| `layer: "back"` | drawn behind the wall's other nodes |
| `title`, `viewBox`, `backdrop: false`, `closeup: {with, size}` | close-up tuning |

### Lock types

| `type` | Player does | Fields |
|---|---|---|
| `none` | presses OPEN | |
| `key` | selects an item, clicks the keyhole | `item`, `consume` (default true) |
| `code` | digit wheels + TRY | `answer: "417"`, `start` |
| `letters` | letter wheels + TRY | `answer: "TIDE"` |
| `symbols` | symbol wheels + TRY | `symbol` (a symbol-set prop), `answer: [indices]` |
| `keypad` | presses keys in order (checks automatically) | `answer: "314"`, or `symbol` + index list; `keys`, `cols` |
| `time` | moves clock hands + SET | `answer: "8:20"`, `start: "4:10"`, `step` |
| `dial` | drags a dial round | `answer` (degrees), `step` (30) |
| `slider` | slides to a value | `answer`, `min`, `max`, `step` |
| `switches` | sets levers | `answer: [1,0,1]`, `start`, `links` (lights-out) |
| `tiles` | fixes a tile grid | `rows`, `cols`, `mode` swap\|rotate\|slide\|cycle\|toggle, `answer`, `start`, `symbol` or `cell` |
| `rotate` | drags the prop itself round | `answer` (degrees), `step` (90) |
| `hold` | presses and holds | `ms` |
| `items` | puts items in | `needs: { "fuse": 3 }` (same as an object's `needs`) |
| `condition` | nothing: opens itself when a condition becomes true | `when` |

All locks accept `sfx`, `button`, `label` and `aria`. `dial`, `slider`, `switches` and `tiles` open by themselves when they are right. Give them `"confirm": "TEST IT"` (or `true`) to make the player press a button instead, so nobody can sweep a dial until it clicks; a wrong try then says `text.wrong`. Without `confirm`, `text.wrong` shows as a caption when a dial, slider or `rotate` is let go in the wrong place. Objects interact through state: a socket opening (`panel_open`) can power an exit (`requires`), a switch (`lamp_on`) can reveal a clue (`when`) or open a `condition` lock, and a chest's dials show on its hasp as you turn them.

Everything in the sections below still works alongside objects, for the parts of a day that need something custom.

---

## 1. Value rules (used everywhere)

| You write | It means | Example |
|---|---|---|
| a number, `true`, a list | itself | `250`, `[0, 0, 0]` |
| a string starting with `=` | an **expression** | `"=placed+1"`, `"=beacon?'lamp':'#4a3b2a'"` |
| any other string in a text field | a **template**: `{…}` parts are expressions | `"You hold {count('prism')} prisms."` |
| a condition (`when`, `if`, `guard`, `done`, `disabled`) | an expression, with or without `=` | `"pocketOpen && !keyTaken"` |
| a colour | a palette name, `@id` for a gradient or pattern, or any CSS colour | `"brass"`, `"@gSky"`, `"#000"` |

Any object may carry a `"//"` key for comments. The engine ignores it.

### Expressions

These are JavaScript-like expressions with no statements and no assignment:

- **Literals:** numbers, `'text'` or `"text"`, `true` `false` `null`, lists `[1, 2, 3]`
- **Operators:** `! - + * / %`, `< <= > >=`, `== !=` (lists compare item by item), `&& ||`, `a ? b : c`
- **Indexing:** `chest[0]`, `p[1]`, `list.length`

Names resolve in this order:

1. Locals: `let` names, `repeat` variables, symbol parameters, widget locals
2. `state` variables
3. `consts`
4. System names:

| Name | Value |
|---|---|
| `selected` | id of the selected inventory item, or `''` |
| `wall` | id of the wall in view |
| `view` | id of the open close-up, or `''` |
| `hints` | hints revealed |
| `wrongs` | `wrong` effects so far |
| `escaped` | true after `escape` |
| `elapsed` | seconds since the start |
| `touch` | true on a phone held upright |
| `PI`, `TAU` | the circle constants |

**Functions:**

| Group | Functions |
|---|---|
| Inventory and progress | `has(item)` `count(item)` `seen(view)` |
| Maths | `abs` `min` `max` `floor` `ceil` `round(x,d)` `sqrt` `pow` `sign` `sin` `cos` `tan` `atan2` `rad(deg)` `deg(rad)` `mod(a,n)` (always ≥ 0) `clamp(x,lo,hi)` `lerp(a,b,t)` |
| Lists and text | `len` `join(list,sep)` `split(s,sep)` `str` `num` `upper` `lower` `pad(x,n,ch)` `includes(list,x)` `indexOf(list,x)` `at(list,i)` (wraps) `slice` `reverse` `sort` `sum` `all(list[,v])` `any(list[,v])` `countOf(list,v)` `range(n)` `range(a,b)` `rotate(list,k)` `plural(n,'one','many')` `choose(c,a,b)` |
| Clocks | `clock(minutes)` gives `"8:20"` on a 12-hour dial |

---

## 2. Top level

```jsonc
{
  "engine": "1.0",
  "number": 2,                          // shown as #2; the file is days/002.json
  "date": "2026-12-17",                 // must be later than the day before
  "door": { "prop": "panelDoor", "with": { "color": "rose" } },   // its door in Past rooms: any door prop that has "open"
  "title": "The Glasshouse",
  "meta": { "search": "…" },            // 2–4 sentences describing the page (for search)
  "story": { "intro": ["…", "…"], "outro": "…" },   // outro is shown on the results card
  "intro": { "preview": "wallId", "start": "wallId", "help": "…" },
  "theme": { … },                       // §3
  "ui": { "loading": "…", "slots": 4, "text": { … } },   // §3
  "sound": { "ambient": "rain", "custom": { … } },        // §9
  "defs": { "gradients": {}, "clips": {}, "patterns": {} },   // §4.5
  "consts": { "ANSWER": [4, 1, 7] },    // read-only values
  "state": { "drawerOpen": false, "lock": [0, 0, 0] },   // every variable the room uses, with its start value
  "items": { … },                       // §6
  "symbols": { … },                     // §4.4: reusable drawings
  "room": { "size": [1000, 620], "label": "The keeper's quarters", "background": [ …nodes ], "grain": true },
  "walls": [ { "id": "door", "name": "Door wall", "g": [ …nodes ], "onEnter": [ …effects ] } ],
  "views": { "id": { … } },             // §5: close-ups
  "actions": { "name": [ …effects ] },  // §7: named effect lists
  "rules": [ { "when": "…", "do": [ … ], "once": true } ],   // §7.3
  "onStart": [ …effects ],
  "goals": [ { "id": "…", "done": "…", "hints": ["…", "…", "…"] } ],   // §8
  "results": { … },                     // §8
  "walkthrough": [ … ]                  // §10: the solution, used by the automatic test
}
```

`walls` is the turning order. There can be 1 to many walls. With one wall the arrows are hidden.

---

## 3. Look and feel

### `theme`

```jsonc
"theme": {
  "googleFonts": "family=IM+Fell+English&family=Kalam:wght@400;700",
  "fonts": { "display": "'IM Fell English SC',Georgia,serif", "body": "…", "hand": "Kalam,cursive", "serif": "Georgia,serif" },
  "palette": { "ink": "#2b2726", "wall": "#7e97a1", "brass": "#c4a04c" },
  "ui": { "bg": "#1c2327", "text": "#ebdfc3", "accent": "#c4a04c" }
}
```

- **`palette`** holds the art colours. Drawing nodes use these names. `ink` is the outline colour of the house style.
- **`fonts`**: `display` is for titles, labels and buttons. `body` is for normal text. `hand` is for journals and letters. `serif` is for numbers and printed matter.
- **`ui`** holds the page colours. Every key is optional; anything left out keeps the Lighthouse value.

| Key | Used for |
|---|---|
| `bg` | page background |
| `text` | main text colour |
| `accent`, `accentHi`, `accentLo` | main buttons, their hover colour and their shadow |
| `muted` | secondary text |
| `line` | borders |
| `dark` | outlines on UI |
| `panel`, `panelHi`, `overlay` | inventory slots, popovers, the close-up backdrop |
| `good` | success captions |
| `badge`, `badgeText` | the results badge |
| `banner`, `glow` | the escape banner |
| `nav`, `navHi`, `dot` | side arrows and the wall dots |
| `slotLine`, `slotSel`, `selRing` | inventory slots |
| `metal`, `metalMid`, `metalLo`, `metalBtn`, `metalBtnHi` | locks, keypads and their buttons |
| `dial`, `tile` | digit wheels and symbol tiles |
| `paper`, `paperLine`, `paperEdge`, `paper2`, `paperInk`, `paperMuted`, `pin` | notes |
| `frame` | the window frame |
| `preview` | the intro picture background |
| `lamp` | highlight glow |

### `ui`

- **`ui.slots`** is how many empty inventory slots show.
- **`ui.text`** overrides any engine wording:

`brand` `challenge` `enter` `back` `restart` `restartQ` `yes` `no` `hint` `hintCount` `hintsTitle` `hintsNone` `reveal` `hintsDone` `close` `selected` `escaped` `collect` `inspect` `copy` `replay` `copied` `copyBlocked` `time` `hintsUsed` `status` `statusValue` `turnLeft` `turnRight` `soundOn` `soundOff` `startDesktop` `startTouch` `inventory` `timer` `hints`

---

## 4. Drawing

All art is vector drawing in the house style. Shapes wobble slightly, as if drawn by hand, and outlines are 3 px ink. The wobble is seeded from the node's place in the file, so a room looks the same on every load.

A wall is drawn in a `room.size` box (1000 × 620 by default). `room.background` is drawn behind every wall, then the wall's own `g`, then a paper grain.

### 4.1 Shapes

Each node is an object whose **kind key** holds the arguments. Arguments may be expressions.

| Kind | Arguments | Notes |
|---|---|---|
| `rect` | `[x, y, w, h, jitter=1.4]` | hand-drawn box |
| `circle` | `[cx, cy, r, jitter=1, points=28]` | |
| `ellipse` | `[cx, cy, rx, ry, jitter=1, points=28]` | |
| `poly` | `[[x,y], …]` + `"j"` (jitter, 1.4) + `"open": true` | any polygon |
| `line` | `[x1, y1, x2, y2, jitter=1.4]` | |
| `path` | `"M… L… Z"` | exact SVG path, no wobble |
| `wave` | `[x0, x1, y, amp=3, step=24]` | sea and waves |
| `band` | `[y, amp, step, bottom, x0=-20, x1=620]` | a wave filled down to `bottom` |
| `gear` | `[r, teeth, jitter=.4]` | centred on 0,0 |
| `rain` | `[x0, x1, y0, y1, dx=13, dy=40, len=13, slant=-3]` | |
| `annulus` | `[cx, cy, r1, r2, deg0, deg1]` | ring segment |
| `arc` | `[cx, cy, r, deg0, deg1]` | open arc |
| `star` | `[cx, cy, r1, r2, points=5, jitter=.6]` | |
| `zigzag` | `[x0, y0, x1, y1, teeth=8, h=6, jitter=.6]` | saw edges, torn paper |
| `crack` | `[x0, y0, x1, y1, segments=6, spread=8]` | cracks, lightning |
| `blob` | `[cx, cy, r, wobble=.18, points=14]` | stains, bushes, clouds |
| `spiral` | `[cx, cy, r0, r1, turns=3, steps=60]` | |
| `text` | `"template"` + `at`, `size`, `font`, `anchor`, `weight`, `spacing`, `italic`, `lines`, `lh` | `font`: display, body, hand, serif, mono, sans |
| `image` | `"data:image/png;base64,…"` + `at`, `size` | only inline images; nothing loads from the internet |

With `"exact": true`, `rect`, `circle`, `ellipse`, `line` and `poly` are drawn precisely, with no wobble. `rect` also takes `rx`.

### 4.2 Structure

| Kind | Form | Notes |
|---|---|---|
| `g` | `{ "g": [ …nodes ] }` | group |
| `repeat` | `{ "repeat": 8, "g": [ … ] }` or `{ "repeat": "=chest", "as": "k", "index": "i", "g": [ … ] }` | repeat a count or a list; `i` is the index |
| `use` | `{ "use": "flag", "with": { "k": 2, "x": 10 } }` | draw a symbol with parameters |
| `embed` | `{ "embed": [x, y, w, h], "viewBox": "0 0 400 500", "fit": "slice", "g": [ … ] }` | a picture inside a frame, such as a view through a door |

### 4.3 Properties (on any node)

| Property | Meaning |
|---|---|
| `when` | draw only when true |
| `fill`, `stroke`, `sw`, `opacity`, `fo`, `so`, `dash`, `lj`, `lc` | paint: fill, outline, stroke width, opacity, fill opacity, stroke opacity, dash, line join, line cap |
| `pen: true` | use the house outline (ink, 3 px, round) |
| `at: [x, y]`, `rotate`, `origin: [x, y]`, `scale`, `transform: "…"` | placement |
| `cssRotate`, `cssTransform` | an animated transform; use with `cls: "hand"` or `"smooth"` for a springy move |
| `cls` | animation classes; templates allowed, such as `"spin{beacon?' on':''}"` |
| `clip`, `mask`, `filter`, `blur: 1\|2\|4\|8` | effects |
| `clipPath: "M…Z"` | on a `g`: show only what falls inside this path, in the group's own coordinates |
| `seed` | share one wobble between nodes. Two nodes with the same seed get identical jitter. |
| `pe: "none"` | ignore clicks |

**Animation classes:**

| Class | Effect |
|---|---|
| `spin` + `on` (+ `rev`, `fast`, `slow`) | spinning |
| `spinSlow` | very slow spinning |
| `pend` + `on` | pendulum swing |
| `sweep` | searchlight sweep |
| `lh` | lighthouse beam |
| `rain` | falling rain |
| `flash` | lightning |
| `blink` | blinking |
| `pulse`, `glow`, `ember`, `breathe`, `beat` | glowing and throbbing |
| `bob`, `float` | bobbing up and down |
| `sway`, `wobble` | hanging or standing sway |
| `flicker` | candle flicker |
| `drift` | slow sideways drift |
| `shiver` | shaking |
| `drip` | dripping |
| `twinkle` | stars |
| `crank` + `turn` | a crank turned twice |
| `face` + `open`, `leaf` + `open`, `lid` + `open` | hinged parts that swing open |
| `slide`, `smooth`, `hand`, `fade` | transitions for parts that move when the state changes |
| `ready` | pulsing highlight on a valid target |

### 4.4 Symbols

```jsonc
"symbols": {
  "flag": { "params": { "k": 0, "x": 0, "y": 0, "w": 10, "h": 6 }, "g": [ …nodes using k, x, y… ] },
  "key":  [ …nodes ]                                   // a symbol with no parameters
}
```

All uses of a symbol share the same hand-drawn wobble. That keeps an object identical in the room and in its close-up.

### 4.5 Defs

```jsonc
"defs": {
  "gradients": { "gSky": { "type": "linear", "x1": 0, "y1": 0, "x2": 0, "y2": 1, "stops": [[0, "#19242b"], [1, "#42535b", 0.9]] },
                 "gGlow": { "type": "radial", "stops": [[0, "#ffe9a0", 0.95], [1, "#ffe9a0", 0]] } },
  "clips":     { "cPend": [ { "rect": [565, 282, 40, 150], "exact": true } ] },
  "patterns":  { "pWall": { "kind": "stripes|dots|checks|grid|bricks|custom", "size": 12, "color": "wallD", "bg": "wall", "width": 2, "angle": 45 } }
}
```

Refer to a gradient or pattern as a colour with `"@gSky"`. Refer to a clip as `"clip": "cPend"`.

---

## 5. Interaction

### 5.1 Hotspots (on walls)

```jsonc
{ "use": "coat", "hot": { "label": "Oilskin coat", "box": [596, 178, 140, 266], "tip": [666, 164], "open": "coat" } }
```

- **`box`** is the click area.
- **`tip`** is where the hover label sits, in wall coordinates.
- **`open`** names a close-up. Use `onClick` instead to run effects straight from the wall.

Hotspots can sit inside symbols. They are live on walls and inert in close-ups.

### 5.2 Click targets (in close-ups)

Any node may have `"onClick": "actionName"` or `"onClick": [ …effects ]`, plus `"label"` (read aloud and used by the tests) and `"tab"` (a condition for keyboard focus).

**Using an item** is a click whose effects check `selected`:

```jsonc
"keyhole": [ { "if": "selected=='key'", "then": [ …open… ], "else": [ { "wrong": "It is locked." } ] } ]
```

To light up a target while the right item is held:

```jsonc
{ "rect": […], "cls": "ready", "when": "selected=='key'" }
```

### 5.3 Manual movement: drag and hold

These work on any drawing node in a close-up.

```jsonc
{ "use": "painting", "rotate": "=angle", "origin": [300, 200],
  "drag": { "mode": "rotate", "var": "angle", "center": [300, 200], "step": 90, "onRelease": "checkPainting" },
  "label": "Turn the painting" }
```

| Property | Options |
|---|---|
| `drag.mode: "rotate"` | turn around `center`. Options: `step` (snap), `min`, `max`, `wrap` (default 360; `false` keeps counting turns), `ratio` |
| `drag.mode: "slide"` | move along `axis: "x"\|"y"`. Options: `scale` (units per value), `min`, `max`, `step` |
| `hold` | `{ "ms": 1500, "var": "pump", "onComplete": [ … ], "keep": false, "sfx": "pour" }` sets `var` from 0 to 1 while held, and resets it on early release unless `keep` is true |

Drag also accepts `onChange` (runs on each snapped step, with local `v`) and `sfx`. Keyboard arrows also work, so these stay accessible.

The node only reports the value. The drawing shows it through expressions such as `"rotate": "=angle"`.

---

## 6. Items

```jsonc
"items": {
  "key":   { "name": "Small brass key", "icon": { "viewBox": "-14 -14 64 28", "sw": 2, "g": [ { "use": "key" } ] } },
  "prism": { "name": "Glass prism", "stack": true, "icon": { … } },
  "lens":  { "name": "Lens", "icon": { … }, "view": "lensView",
             "combine": [ { "with": "tube", "run": [ { "take": ["lens", "tube"] }, { "give": "telescope" } ] } ] }
}
```

- The inventory shows items in declared order, with ×N for stacks.
- Clicking an item selects it. Clicking it again deselects it.
- **`combine`**: with one item selected, clicking another runs `run`.
- **`view`** adds an **Inspect** button while the item is selected.

---

## 7. Logic

### 7.1 Effects

An effect list runs top to bottom.

| Effect | What it does |
|---|---|
| `{ "guard": "cond" }` | stop this list unless the condition holds |
| `{ "if": "cond", "then": [ … ], "else": [ … ] }` | branch |
| `{ "let": { "n": "=placed+1" } }` | local value for the rest of the list |
| `{ "set": { "var": value, … } }` | set state |
| `{ "inc": { "var": 1 } }` | add |
| `{ "toggle": "var" }` | flip true and false |
| `{ "setAt": { "var": "lock", "index": 0, "value": 4 } }` | set one list entry |
| `{ "cycle": { "var": "chest", "index": 2, "by": 1, "mod": 5 } }` | step a value round a cycle (leave out `index` for a plain number) |
| `{ "swap": { "var": "tiles", "a": 0, "b": 3 } }` | swap two entries |
| `{ "push": { "var": "seq", "value": "'A'", "max": 4 } }`, `{ "pop": "seq" }`, `{ "shift": "seq" }` | edit a list |
| `{ "reset": "var" }` | back to its start value |
| `{ "give": "key" }`, `{ "give": ["handle", "prism"] }`, `{ "give": { "coin": 3 } }`, `{ "take": … }` | inventory |
| `{ "select": "key" }`, `{ "deselect": true }` | selection |
| `{ "say": "text" }` | footer message |
| `{ "fb": "text" }` or `{ "fb": { "text": "…", "ok": true } }` | close-up caption; `ok` shows it as a success |
| `{ "wrong": "text" }` | wrong sound, shake and caption |
| `{ "shake": true }` | shake only |
| `{ "sfx": "name" }` | play a sound |
| `{ "open": "view" }`, `{ "close": true }` | close-ups |
| `{ "goWall": "id" }`, `{ "turn": 1 }` | walls |
| `{ "delay": 2100, "then": [ … ] }` | run later; locals are kept |
| `{ "banner": "text" }` | big centred banner |
| `{ "escape": { "wall": "door", "set": { "doorOpen": true }, "banner": "…", "timing": { "close": 1100, "banner": 2800, "finish": 5000 } } }` | the standard win: stop the clock, show the exit, banner, results |
| `{ "finish": true }` | go straight to results |
| `{ "run": "actionName" }` | call a named action |
| `{ "stop": true }` | stop |
| `{ "log": "expr" }` | print to the browser console while authoring |

### 7.2 Actions

`actions` holds named effect lists. Anything that takes effects also takes an action name, such as `"onClick": "keyhole"`.

### 7.3 Rules

Rules are reactive triggers, checked after every change:

```jsonc
"rules": [ { "when": "all(levers, 1)", "do": [ { "sfx": "chime" }, { "set": { "hatchOpen": true } } ] } ]
```

A rule fires when its condition becomes true. `once: false` lets it fire every time the condition becomes true again.

### 7.4 Hooks

- `onStart` runs when the game starts.
- `walls[].onEnter` runs when a wall comes into view.
- `views.*.onOpen` and `views.*.onClose` run when a close-up opens or closes.

---

## 5b. Close-ups (`views`)

```jsonc
"chest": {
  "title": "Sea chest",
  "caption": "{chestOpen?'':'Four flag dials sit on a brass hasp.'}",   // shown when no feedback is showing
  "onOpen": [ … ],
  "body": [ …blocks ]
}
```

Blocks sit side by side and wrap on small screens. Every block takes `when`.

| Block | What it is | Key fields |
|---|---|---|
| `art` | a drawing | `viewBox`; `size` s\|m\|l\|xl; `frame` zoom\|window\|round\|none; `backdrop: true` (draws `room.background` behind, for zooming into a wall); `shake`; `grain`; `label`; `g` |
| `note` | paper | `style` journal (lined, handwritten) \| pinned (printed notice) \| letter \| card; `title`, `subtitle`, `paragraphs` (use `**bold**` and `*italic*`), `table: {head, rows}`, `sketch: {viewBox, g, big}` (a small doodle in the corner; `big: true` for a diagram the player has to read) |
| `controls` | a column of controls | `children` |
| `row` | a row | `children` |
| `button` | main button | `label`, `onClick`, `disabled`, `style: "alt"` |
| `collect` | success caption and COLLECT button | `label`, `onClick`, `button` |
| `text` | a line of text | `text`, `style` small\|ok\|cap |
| `dials` | combination wheels | `var` (list), `values` (N, or a list of labels), `symbol` (drawing per value, local `v`), `symbolViewBox`, `names` (spoken names), `look: "lock"` (brass lock plate), `bolt` (condition: bolt slid back), `disabled`, `aria {up, down, shows}`, `submit {label, onClick}`, `onChange` |
| `stepper` | −/+ rows | `rows: [{label, var, step, min, max, wrap, aria:[back, fwd]}]`, `onChange` |
| `keypad` | press keys in order | `var` (list), `keys` (strings or `{label, value, symbol, aria}`), `cols`, `length`, `auto` (submit when full), `roll`, `mask`, `look` (stone\|wood), `submit` (label), `onSubmit`, `onPress`, `clear` |
| `switches` | levers or toggles | `var` (list of 0/1), `count`, `labels`, `look` toggle\|lever\|button, `links` (`links[i]` = others that flip with i, for lights-out), `lamps`, `name`, `onChange` |
| `slider` | a sliding control | `var`, `min`, `max`, `step`, `orient: "v"`, `label`, `marks`, `show` (template, local `v`), `onChange`, `onRelease` |
| `rotor` | a knob turned by dragging | `var` (degrees), `step`, `min`, `max`, `wrap`, `dial` (static drawing), `face` (turning drawing), `label`, `show`, `onChange`, `onRelease` |
| `grid` | tile puzzles | `var` (list), `rows`, `cols`, `mode` cycle\|rotate\|toggle\|lightsout\|swap\|slide, `n`, `empty` (slide gap value), `cell` (drawing; locals `v i r c picked`), `cellViewBox`, `cellSize`, `onChange`, `aria` |

A `grid` with `mode: "swap"` and a `cell` drawing that shows piece `v` of a picture is a rearrange-the-torn-pieces puzzle. `mode: "rotate"` makes turn-the-tiles puzzles, and `mode: "slide"` makes a sliding puzzle.

Widgets change their own variable, play a tick and clear the caption. Checking the answer is up to the file, through `submit`, `onChange` or a rule.

---

## 8. Hints and results

```jsonc
"goals": [ { "id": "key", "done": "keyTaken", "hints": ["gentle", "closer", "the answer"] } ]
```

The hint button always serves the first goal that is not done, so hints follow the player's progress. Every revealed hint counts in the result.

```jsonc
"results": {
  "badges": [ { "maxHints": 0, "label": "PERFECT ESCAPE" }, { "maxHints": 2, "label": "CLEVER ESCAPE" }, { "label": "ESCAPE ARTIST" } ],
  "note": "{lockWrong?lockWrong+' wrong tries':'First try!'}",
  "background": { "viewBox": "-300 0 1000 500", "g": [ { "use": "exterior" } ] }
}
```

Results templates also see `time`, `num`, `title` and `badge`. Leave out `share`: the standard text has one square per goal and a link to the day.

---

## 9. Sound

All sound is made in the page. Nothing loads.

**`sound.ambient`** is a preset name or a list of layers.

- Presets: `storm` `rain` `wind` `sea` `hum` `night` `drip` `clock` `cave` `none`
- Layers: `{ "noise": "lowpass|bandpass|highpass", "freq", "q", "gain", "lfoFreq": [rate, depth], "lfoGain": [rate, depth] }`, `{ "tone": 55, "type": "sine", "gain": .03 }` and `{ "every": 1.7, "tick": [freq, vol, len] }`

**`sfx`** names:

`click` `tick` `step` `wrong` `solve` `pick` `glass` `install` `ratchet` `beacon` `unlock` `creak` `chime` `thud` `splash` `paper` `drawer` `switch` `beep` `buzz` `bell` `gong` `whoosh` `sparkle` `coins` `pour` `zap` `pop` `knock` `slide` `magic` `clunk` `none`

**Custom sounds:**

```jsonc
"sound": { "custom": { "foghorn": [ { "tone": { "f": 70, "dur": 2, "type": "sawtooth", "vol": 0.08 } }, { "tick": { "at": 0.1, "f": 300, "vol": 0.1, "len": 0.3 } } ] } }
```

---

## 10. Walkthrough (the automatic solvability test)

`walkthrough` is the solution written as player actions. `tests/play.mjs` plays it with real clicks on desktop and phone sizes. A day ships only when it reaches the results screen.

| Step | Does |
|---|---|
| `{ "click": "aria label", "times": 2 }` | click a hotspot, target or labelled button |
| `{ "press": "BUTTON TEXT" }` | click a button by its text |
| `{ "select": "Item name" }` | pick from the inventory |
| `{ "turn": "left\|right", "times": n }` | turn walls |
| `{ "back": true }` | close the close-up |
| `{ "wait": ms }` | wait |
| `{ "expect": "text" }`, `{ "expectItem": "name" }`, `{ "expectWall": "name" }` | checks |

---

## 11. Tools

See `README.md`.

## 12. Adding new primitives

New shapes go in `SHAPES` in `engine/core.js`. New blocks go in `Block` in `engine/engine.js`. New effects go in `exec`, new sounds in `SFX`, and new animation classes in `engine/engine.css`. List each new name in the catalogue arrays in `core.js` so the validator accepts it, then document it here.
