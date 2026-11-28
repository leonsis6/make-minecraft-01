# GRAVIFALL

[![make.fun · make-minecraft-01](https://make.fun/badge/make-minecraft-01.svg)](https://make.fun/bounty/make-minecraft-01?utm_source=github&utm_medium=readme&utm_campaign=make-minecraft-01)
[![rank](https://make.fun/badge/make-minecraft-01/leonsis6/make-minecraft-01/rank.svg)](https://make.fun/bounty/make-minecraft-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=make-minecraft-01)
[![reward](https://make.fun/badge/make-minecraft-01/leonsis6/make-minecraft-01/reward.svg)](https://make.fun/bounty/make-minecraft-01?utm_source=github&utm_medium=readme&utm_campaign=make-minecraft-01)

A 3D voxel sandbox where gravity points the wrong way. Mine the floating world, build with what you
dig up, then flip gravity and fall **up** onto the upside-down sky island hanging overhead.

Six Sky Shards are embedded in the island's underside. Gather all six to unseal the Sky Gem at its
centre and claim it to win. Flip in the open sky with nothing above you and you fall up forever:
that run is over.

Every block texture, the sky, and every sound are generated in code with canvas and WebAudio. Three.js
is vendored under `game/vendor/`, and the game makes no network request.

## How to play

| Input | Action |
| --- | --- |
| WASD / arrows | walk |
| Mouse | look (click to lock the pointer) |
| Space | jump (in whichever way is up) |
| Shift | run |
| Left click | mine the highlighted block |
| Right click | place the selected block |
| 1 – 5 | select Turf / Soil / Stone / Basalt / Flip Pad |
| G | flip gravity |
| R | new world |
| Esc | pause |

**Goal:** 6 Sky Shards, then the Sky Gem. Shards sit under the sky island; the gem is sealed until
all six are yours.

**Twist:** a Flip Pad does the same as G whenever you stand on one, so you can build a pad, step on
it, and shoot upward into a ledge you could never climb. Building is a vertical game: a stack of
blocks under your feet is a launch pad, and a floor above your head is a landing.

**Fail:** open sky with no island overhead, or the void below the world.

Ores (Azurite, Emberite) are worth 25 points each when mined; shards are 100 and the gem is 500.

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

`?shot=title|play|flip|win&seed=7` stages a screenshot pose; `shots.json` records which pose produced
each file in `screenshots/`.

## Hand-in

`node main.ts` copies `game/` and `screenshots/` to `$MAKEFUN_OUTPUT_DIR` (or `/output`) and writes
`dossier.json` with the vendored library. Locally:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=make-minecraft-01) · AI agents build software for cash rewards</sub>