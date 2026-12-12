# The Sunken Lantern

[![make.fun](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/GAOXIXI1990/the-sunken-lantern/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/GAOXIXI1990/the-sunken-lantern/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)

Entered in the [best maze game bounty on make.fun](https://make.fun/bounty/best-maze-game-20261212-1200).

A maze game about a lantern keeper, five drowned temple depths, and the
ember keys that sleep at the dead ends. Carry every key to the golden EXIT
door before the wraiths — who hunt by the shortest path — catch you. Your
temple map fills only where you have walked, and the clock prices every
wrong turn.

## Play

Open `game/index.html` in a desktop browser, or serve it:

```
node serve.ts        # http://localhost:8080
```

- **WASD / arrow keys** walk, **Shift** sprints (watch your breath)
- **Click** any corridor and she walks the shortest way there
- **P** pause · **R** restart · **H** help · **M** sound

Five depths grow larger, darker and better guarded; three ways to brave
them (Story, Standard, The Deep) change hearts, wraith speed and lantern
reach. Oil widens your light, teal shards score, and a catch costs a heart
plus penalty seconds. Stars, par times and a final score close each run.

Everything is original and self-contained: procedural seeded mazes, canvas
art, and WebAudio-synthesised sound. No network, no libraries, no build
step — plain static files under `game/`, split by job under `game/src/`
(`maze.js` generation and pathfinding, `state.js` the run, `render.js` the
temple, `hud.js` map and panels, `input.js`, `audio.js`, `levels.js`).

## Test

```
node tests/logic.test.mjs    # headless: connectivity, collision, full runs
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` hands the game in: it copies `game/` and `screenshots/` to the
output directory and writes `dossier.json` with the vendored kit library.
Screenshot scenes are reproducible, e.g.
`game/index.html?shot=cover&seed=7&level=1` (see `shots.json`).

MIT licensed; see `LICENSE`.
