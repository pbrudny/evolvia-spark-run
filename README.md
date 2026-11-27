# Evolvia game template

*Play, create, evolve.*

The starting point for every game in [Evolvia](https://github.com/pbrudny/evolvia), the game its players build. Each new Evolvia game is a copy of this repo. Players suggest changes ("What if…?"), AI builds them, and this template decides what a change must keep working.

It comes with a tiny sample game, **Spark Run**: move with the arrow keys, collect every spark to clear a level, avoid the red drifters. It is here to test the template, not as the final game.

## What is in it

```
game/sim.js        all game rules: create(seed), step(state, input), hash(state), milestones
game/render.js     draws the state on a canvas
game/main.js       game loop, keyboard, sends milestones to the platform
game/platform.js   the only way the game talks to Evolvia (fixed file)
milestones.json    the milestones, for the platform (npm run meta writes it; a gate keeps it in sync)
index.html         the page, with a strict Content-Security-Policy
tests/             rule tests
bot.js             a bot that plays the game with no browser
gates.mjs          all automatic checks (fixed file)
constitution.md    the rules every change must keep
```

## Play it locally

Any static file server works:

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000. Outside the platform, the game prints its platform messages to the browser console.

## Check it

```bash
node gates.mjs            # all checks, a few seconds
node bot.js --games 30    # how far the bot gets, and how fast
node tests/rules.test.mjs # rule tests only
```

The gates:

| Gate | Checks |
|------|--------|
| contract | `game/sim.js` exports the functions the platform needs, the milestones are valid, and `milestones.json` matches them |
| syntax | every file parses |
| rule tests | `tests/*.test.mjs` pass |
| determinism | the rules use no randomness or clock of their own, and 5 recorded bot games replay identically |
| bot playtest | the bot reaches the first milestone in at least 80% of 20 games, and no milestone's `minSeconds` would reject fast players |
| performance | one step takes under 1 ms on average and under 16 ms at worst |
| content policy | no network, external URLs, eval, cookies or navigation; `platform.js` unchanged; the CSP is still in place |

## The contract with the platform

The game runs in a sandboxed frame on its own address. It sends exactly three messages to the Evolvia page:

| Message | When | What the platform does |
|---|---|---|
| `session-start` | the game starts | notes the start time for this player and version |
| `milestone` | the player reaches a milestone | checks it was not faster than `minSeconds`, then unlocks "What if…?" for this version |
| `session-end` | the game is over | records play time and score |

## Rules for changes

See [constitution.md](constitution.md). In short: keep the game playable, keep a milestone reachable, keep the rules deterministic, talk to nothing outside, nothing offensive, one change per suggestion, a test for every rule.

## Credits

Part of Evolvia, a class project for Event Driven Programming at [akademiata.pl](https://akademiata.pl). Design and student credits: [pbrudny/evolvia](https://github.com/pbrudny/evolvia).
