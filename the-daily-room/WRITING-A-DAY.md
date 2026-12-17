# Writing a day

A day is one JSON file. `SPEC.md` is the format; §0 (objects) covers most of what you need. This page is about making a *good* one.

## The shape never changes

Players come back for a familiar format, so every day has the same size and difficulty. `days/002.json` (Gran's Bakery) is the yardstick, approved by the owner.

- 4 walls, 7 goals, 3 hints per goal, 60 to 125 inputs in the walkthrough.
- The 7 goals follow this rhythm, in roughly this order:
  1. **A gift.** Something on the first wall opens or comes loose, and gives an item. No thinking.
  2. **Use it.** The item changes the room, and that change reveals a clue.
  3. **Think.** Combine exactly two clues found in different places.
  4. **Think.** A different kind of thinking. An item you can read (`view`) plus something on a wall works well.
  5. **Use it.** The reward changes the room again.
  6. **Think.** The best puzzle of the day, and it needs that change.
  7. **Leave.** Quick and satisfying.
- Aim for a blind player's difficulty of 4.5 to 5.5 out of 10 (the bakery is 3). The three Think steps should each need a real moment of thought: an inference, an order to work out, a rule with a twist, two clues that only make sense together. Copying a symbol or a number from one place to another doesn't count.
- Harder means more thinking. It never means a longer walk, smaller text, a vaguer clue, a pixel hunt or an unfair leap. After the third hint or the reveal, the player should say "of course".
- No lock should fall to sweeping or a few guesses. Use `confirm`, more options, or a cost-free reply that sends the player back to the clue.
- A goal never needs more than two clues. Never three.
- No outside knowledge. No trivia, no notation a player might not know, no real languages or Morse. If a code needs a key, the key is in the room.
- Colour never carries a clue alone. Shape, position, number or words must also tell the answer.

## Everything else must change

Theme, place, story, tone, colours, fonts, backdrop, exit, the kind of thinking, locks and answers. `node tools/variety.mjs` fails on repeats, but it can't judge ideas, so read the titles and puzzles of recent days too. Each day has one **signature puzzle** that no other day has.

## What makes it good

- **Cause and effect you can see.** Lighting the bakery's oven steams up a mirror on the same wall. Say what changed in `text.opened`, and say where to look if it's on another wall.
- **Clues are things that belong in the place**, not notes that say "the code is in the painting".
- **No skipping.** Before a step is done, its clue must be hidden, not just greyed out. For clue text that needs power, write `"text": "=power_open?'WORDS':''"`. Ask of each lock: could I open this without the step before it?
- **No red herrings that look like clues.** Digits, symbols, letters and odd counts on scenery will be tried on locks. Check the defaults of decorative props (a calendar's ringed day, a clock's time, a plaque's words, symbols on a chest) and set them to something harmless.
- **Anything big or curious answers a click.** A crate or dresser that ignores the player feels broken. Give it `"kit": "clue"` and one line in `text.look`. Don't let that line sound like a clue.
- **Don't hand over the answer in the step before it.** Say that something changed, not what to do about it.
- **Every try gets an answer.** A wrong item, a wrong setting, an empty hand: each needs a line that differs from the one already showing. The most natural mistake deserves its own.
- **A lock says what it wants**: how many digits, letters or symbols, in `text.look`. A wrong try gets a line with some character.
- **Dry, warm, short writing.** One joke per object at most, and never at the cost of being clear. No em dashes.
- **Hints**: the first points at the right area, the second names the two clues, the third gives the answer outright. Each must make sense on its own.
- No torn-up picture puzzles.
- `"sound": { "ambient": "none" }`. Always.

## Placing things

- A wall is 1000 × 620 with the floor line at y = 545. Keep the important things between x = 120 and 880, because phones crop the sides and players swipe.
- Put 3 to 5 objects on each wall, with air between them. Things on tables need the table's `slots.top`.
- Check that props stand out from the backdrop. Change the backdrop's colours if they don't.
- Labels must be unique in the room, and so must close-up controls ("Keyhole of the desk", not "Desk").
- Anything a player must read has to be readable in its close-up on a phone.

To look up a prop's settings:

```bash
node -e 'const fs=require("fs");for(const f of fs.readdirSync("props").filter(f=>/^[a-z]+\.json$/.test(f)))for(const [k,p] of Object.entries(JSON.parse(fs.readFileSync("props/"+f)).props))if(process.argv.slice(1).some(a=>k===a||(p.tags||[]).includes(a)))console.log(k,p.anchor,p.size.join("x"),JSON.stringify({params:p.params,docs:p.paramDocs,slots:p.slots,capacity:p.capacity,names:p.names}))' stove clock
```

It takes prop ids or tags. `props/_sheets/*.png` are pictures of all of them (`node tools/props.mjs --sheets` draws them).

## Checking

```bash
node tools/validate.mjs drafts/003.json
node tests/play.mjs drafts/003.json --shots /tmp/003 --settle 450    # then look at the pictures
node tests/play.mjs drafts/003.json --browser webkit --mobile --shots /tmp/003m --settle 450
node tools/variety.mjs
```

In the walkthrough, also `expect` the important clues and one wrong try, so it proves that they show.

Then have somebody play it who hasn't seen the file. `tests/blind.mjs` lets an agent do that: it gives a picture and what can be clicked, never the solution.
