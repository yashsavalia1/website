# The Daily Room

A hand-drawn escape room every day, at https://yashsavalia.com/the-daily-room/.

## Adding a day

Add one file, `days/NNN.json`, and push to `main`. Nothing else needs to change: the page shows the highest number, and Past rooms lists them all.

`SPEC.md` explains the format. Copy `days/002.json` as a starting point. Then check it:

```bash
node tools/validate.mjs days/003.json
node tests/play.mjs days/003.json --shots /tmp/003
node tests/play.mjs days/003.json --mobile
```

The deploy checks every day again. If one is invalid, the deploy stops and the live site stays as it was. It does not play the walkthrough, so run `play.mjs` before pushing.

### What every day has in common

- 4 walls, 7 goals, 3 hints per goal. This keeps length and difficulty level.
- Everything else should differ from past days: theme, setting, story, colours, fonts, puzzle ideas, locks, props and answers. Read the recent files in `days/` first.
- No torn-up picture puzzles.
- `sound.ambient` is `"none"` unless a sound has been listened to and approved. The generated loops are only noise, and nobody can judge them from a test.

### What the tests can't tell you

A passing walkthrough only proves the intended path works. Look at the screenshots and ask:

- Can a step be skipped? (The bakery's unlit neon sign was once readable, so its fuse was pointless.)
- Does every clue say how to read it, without giving the answer?
- Do the props stand out against the backdrop?

## What's here

| Folder | Holds |
|---|---|
| `days/` | one JSON file per day, with its solution (`walkthrough`), which is left out of the published copy |
| `props/` | 395 drawings the days are built from. `AUTHORING.md` says how to add more |
| `engine/` | draws and runs a day, and the page around it |
| `tools/` | `site.mjs` builds the site, `validate.mjs` checks days, `props.mjs` checks props and draws contact sheets |
| `tests/` | `play.mjs` plays a day, `site.mjs` checks the page and sharing, `kits.mjs` operates every prop |

## Running it here

```bash
node tools/site.mjs ../_site/the-daily-room --gallery
python3 -m http.server -d ../_site
```

`--gallery` also builds `gallery.html`, a catalogue of every prop. The tests need `npm install` and `npx playwright install` in `tools/`.

## Gotchas

- In a drawing node, the kind is found by key order (`NODE_KINDS` in `core.js`): `repeat`, `embed` and `use` come before `g`.
- `"=expr"` is an expression. Any other string in a text field is a template with `{expr}`.
- Labels of close-up controls must differ from wall labels, because the tests click by label.
- The browser remembers the first result for each day under `the-daily-room` in localStorage. Changing a day's number loses it.
