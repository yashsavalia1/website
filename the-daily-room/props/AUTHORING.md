# Writing props for The Daily Room

A prop is a reusable, hand-drawn object that puzzle rooms place on their walls and in close-ups. Every daily room draws from this library. Props have to be **recognisable at a glance**, **in one consistent house style**, and **configurable** through parameters, so the same prop works in many rooms and with many mechanics.

Read these before you start:
- `props/lighthouse.json`: the reference props (a container with states, a symbol set, items). Copy their structure.
- `props/_sheets/lighthouse-01.png`: what they look like.
- `SPEC.md` §4: every drawing node, shape and property you can use.
- `props/_base.json`: the palette names you may use.

## The file

One file per category: `props/<category>.json`. Edit **only your own file**.

```jsonc
{
  "category": "furniture",
  "props": {
    "writingDesk": {
      "name": "Writing desk",               // shown to people
      "anchor": "floor",                    // floor | wall | table | ceiling | item | room | scene
      "size": [230, 160],                   // [width, height] bounding box in room units
      "desc": "Desk with two drawers; the left one can be locked and opened.",
      "tags": ["furniture", "desk", "wood", "drawer"],
      "roles": ["container", "scenery"],    // which kits suit it: container exit clue pickup socket switch scenery display lock symbol item
      "params": { "open": false, "empty": false, "color": "wood" },
      "paramDocs": { "open": "left drawer pulled out", "empty": "drawer contents taken" },
      "variants": [ {}, { "open": true }, { "open": true, "empty": true } ],   // every visual state, shown in the gallery
      "slots": { "inside": [-60, -55], "top": [0, -160] },                     // points where things sit, relative to the anchor
      "g": [ …drawing nodes… ]
    }
  }
}
```

- **ids** are camelCase, descriptive and unique across the whole library: `writingDesk`, `brassPadlock`, not `desk1`. Use only the ids in your list, plus extras with distinctive names.
- **JSON only.** No comments (use a `"//"` key if needed) and no trailing commas.

## Coordinates and anchors

Room units: a wall is 1000 × 620, and the floor line is at y = 545. Draw each prop around its **anchor point (0, 0)**:

| Anchor | (0, 0) is | The drawing occupies |
|---|---|---|
| `floor` | the middle of the base, standing on the floor | x −w/2…w/2, y −h…0 |
| `table` | the middle of the base, resting on a surface | x −w/2…w/2, y −h…0 |
| `wall` | the centre of a hung or mounted object | x −w/2…w/2, y −h/2…h/2 |
| `ceiling` | the hanging point | x −w/2…w/2, y 0…h |
| `item` | the centre (inventory items, symbols, close-up panels) | x −w/2…w/2, y −h/2…h/2 |
| `room` | the top-left of a full room backdrop | x 0…1000, y 0…620 |
| `scene` | the top-left of a view through a window or door | x 0…600, y 0…380 |

Stay inside the declared `size`. The contact sheet draws it as a red dashed box.

**Scale references (room units):**

| Object | Size |
|---|---|
| door | 190 × 410 |
| desk | 230 wide, 145 high |
| chair seat | 75 high |
| chair back | 160 high |
| grandfather clock | 125 × 470 |
| sea chest | 290 × 200 |
| wall clock | 90 across |
| window | 336 × 256 |
| painting | 160 × 120 |
| book | 30 × 42 |
| mug | 26 tall |
| key | 56 long |
| inventory items | 20–90 on their longest side |
| close-up panels (keypads, dial faces, control panels) | 200–400, anchor `item`, tag `closeup` |

## House style (match `lighthouse-01.png`)

- **Flat colours with a 3 px ink outline.** Every drawing is placed inside a group that already sets `stroke: ink, sw: 3`, round joins. Use `"sw": 2` or `1.5` for details, and `"stroke": "none"` for shading and glow.
- **Hand-drawn wobble.** `rect`, `circle`, `ellipse`, `poly` and `line` wobble by default; that's the style. Use smaller jitter on small parts (for example `[x, y, w, h, 0.4]`), and `"exact": true` only for tiny precise details such as text plates and pips.
- **Volume:**
  - one darker side panel with `"stroke": "none", "opacity": 0.45` in the darker shade
  - a thin lighter highlight line (`brassL`, `white` or `cream`, `"opacity": 0.6`)
  - for floor props, no drop shadow (rooms add their own)
- **Colours:** palette names only (`props/_base.json`), plus gradients `@gBrass @gSteel @gCopper @gGlass @gGlow @gGlowCool @gGlowGreen @gScreen @gNight @gDay @gDusk @gSea @gWater @gFire`. Avoid raw hex. Make the **main colours parameters** (`"color": "wood"`, `"color2"`, `"accent"`), used as `"fill": "=color"`, so a room can repaint the prop.
- **Simple and readable.** Shapes are chunky; no detail smaller than about 4 units at the declared size. Usually 8–40 nodes per prop, and under about 6 KB of JSON.
- **Original designs only.** No logos, brands, characters or copies of a particular existing game's art.

## States: use these parameter names, so kits can drive them

| Param | Type | Meaning |
|---|---|---|
| `open` | bool | opened: lid up, door ajar, drawer out, padlock shackle up |
| `empty` | bool | its contents were taken (draw a hint of contents when `open && !empty`; kits also draw the actual item at `slots.inside`) |
| `on` | bool | powered or switched on, light on, machine running |
| `lit` | bool | flame burning |
| `filled` | number | how many sockets or slots are filled (also set `"capacity": n` on the prop) |
| `value` | number or list | what a display shows: minutes on a clock (0–719), digits, a gauge 0–1, symbol indices |
| `angle` | degrees | for dials and knobs drawn on the prop |
| `k` | number | which symbol, in a symbol set |
| `text` | string | words written on it (draw with `"text": "{text}"`) |
| `broken`, `show` | bool | other visual states |

Use `when` for parts that appear and disappear, and expressions for parts that change (`"fill": "=on?'lamp':'#4a3b2a'"`, `"rotate": "=angle"`, `"cls": "spin{on?' on':''}"`). **Every state must appear in `variants`.**

Animations (via `"cls"`): `spin on rev fast slow`, `spinSlow`, `pend on`, `sweep`, `rain`, `flash`, `blink`, `pulse`, `glow`, `ember`, `flicker`, `breathe`, `beat`, `bob`, `float`, `sway`, `wobble`, `drift`, `shiver`, `drip`, `twinkle`. Rotations need `transform-box`, which these classes already set.

## Kinds of prop

- **Containers** (`roles` includes `container`): `open`, `empty`, and `slots.inside` where an item shows when open.
- **Exits** (`exit`): `open`.
- **Sockets** (`socket`): `filled` and `capacity`. Draw the empty and filled slots.
- **Switches and lights** (`switch`): `on` (or `lit`).
- **Displays** (`display`): `value` and/or `text`.
- **Symbol sets** (`symbol`):
  - one prop per set, with `"count": N`, `"names": [N spoken names]`, a `k` param (0…N−1) and anchor `item`
  - about 50 × 40 per symbol, centred
  - variants show every k
  - they're used on lock dials, keypads and tiles, so each symbol must be distinct at 40 px
- **Items** (`item`): anchor `item`, centred, small, bold, readable as an inventory icon. Add `"color"` params where natural (a gem, a potion).
- **Close-up panels** (`closeup`): a big, detailed face of a mechanism shown in a close-up (keypad plate, safe dial face, fuse box interior). Anchor `item`.
- **Backdrops** (`room`, `scene`): full rooms and outside views, with colour params.

## Workflow

1. Write or extend your file. Start with 3–4 props and check them before doing the rest.
2. Run `node tools/props.mjs <category> --sheets`. It checks structure, colours, expressions and parameters, then writes PNG contact sheets (12 props each) to `props/_sheets/<category>-NN.png`.
3. **Look at every sheet** with the Read tool. Fix anything that is unrecognisable, off-style, outside its dashed box, mis-anchored, or broken in a variant. Iterate until it passes and looks good.
4. At the end, also run `node tools/props.mjs` with no category. It catches id clashes with other categories, which other agents are writing at the same time; rename yours if one clashes.
5. Report the final count, the ids, and anything you could not do.

Don't edit engine files, other categories, `_base.json` or this guide. If you badly need a palette colour that's missing, use a param with a hex default, and mention it in your report.

## How kits drive a prop (match these, or the prop can't be used as a mechanic)

A kit only sets a param that exists in the prop's `params`, and only when the type fits:

| Lock or kit | Sets | So declare |
|---|---|---|
| `code`, `symbols`, `switches` | `value` = list of numbers (digits 0-9, symbol indices, 0/1 levers) | `"value": [0, 0, 0]`, drawn with `repeat` so any length works |
| `letters` | `value` = list of letter indices, 0 = A | `"value": [0, 0, 0, 0]` |
| `time`, `slider` | `value` = one number (minutes 0-719, or the slider's value) | `"value": 0` |
| `dial`, `rotate` | `angle` = degrees clockwise, 0 = pointing up | `"angle": 0` |
| `items` (sockets) | `filled` = 0...capacity | `"filled": 0` plus `"capacity": n` on the prop |
| `switch` | `on` or `lit` | `"on": false` |
| any lock | `open` | `"open": false` |
| contents taken | `empty` | `"empty": false` |

- Keypad presses grow a list from empty, so a keypad display must look right with `"value": []`.
- Props that show symbols take `"symbol": "<symbol set id>"` and draw `{ "use": "=symbol", "with": { "k": "=v" } }`. Default to `signalFlag`, which always exists.
- When `open && !empty`, the kit draws the real item at `slots.inside`, at most 46 units across. Keep that spot clear, dark and roomy; draw only faint generic contents, or none.
- An open door, lid or drawer must stay inside the declared `size`, and the whole `size` box is the click area, so don't pad it.
