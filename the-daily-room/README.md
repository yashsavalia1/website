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

`WRITING-A-DAY.md` says what makes a good day, and what must stay the same and what must differ.

### Drafts

Put unreleased days in `drafts/`. Git ignores it, because this repo is public and the files hold the solutions. `node tools/local.mjs` plays days and drafts on this computer. To release a draft, move it to `days/`.

## What's here

| Folder | Holds |
|---|---|
| `days/` | one JSON file per day, with its solution (`walkthrough`), which is left out of the published copy |
| `props/` | 395 drawings the days are built from. `AUTHORING.md` says how to add more |
| `engine/` | draws and runs a day, and the page around it |
| `tools/` | `site.mjs` builds the site, `local.mjs` plays it here with drafts, `validate.mjs` checks days, `variety.mjs` finds repeats, `props.mjs` checks props and draws contact sheets |
| `tests/` | `play.mjs` plays a day's walkthrough, `blind.mjs` lets an agent play without the solution, `site.mjs` checks the page and sharing, `kits.mjs` operates every prop |

## Running it here

```bash
node tools/local.mjs
```

The tests need `npm install` and `npx playwright install` in `tools/`. `node tools/site.mjs <folder> --gallery` also builds a catalogue of every prop.

## Gotchas

- In a drawing node, the kind is found by key order (`NODE_KINDS` in `core.js`): `repeat`, `embed` and `use` come before `g`.
- `"=expr"` is an expression. Any other string in a text field is a template with `{expr}`.
- Labels of close-up controls must differ from wall labels, because the tests click by label.
- The browser remembers the first result for each day under `the-daily-room` in localStorage. Changing a day's number loses it.
