# GRAVIFALL v3 — flip gravity, forge the Ember Core

[![make.fun · make-minecraft-01](https://make.fun/badge/make-minecraft-01.svg)](https://make.fun/bounty/make-minecraft-01?utm_source=github&utm_medium=readme&utm_campaign=make-minecraft-01)
[![rank](https://make.fun/badge/make-minecraft-01/leonsis6/make-minecraft-01/rank.svg)](https://make.fun/bounty/make-minecraft-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=make-minecraft-01)
[![reward](https://make.fun/badge/make-minecraft-01/leonsis6/make-minecraft-01/reward.svg)](https://make.fun/bounty/make-minecraft-01?utm_source=github&utm_medium=readme&utm_campaign=make-minecraft-01)

A 3D voxel sandbox on a floating world where gravity points the wrong way. Mine the island you stand
on, build with what you dig up, then flip gravity and fall **up** onto the upside-down sky island
hanging overhead.

v2 makes the world worth looking at and gives you more than one thing to chase. A four-minute
day/night cycle carries a visible sun across a bright blue sky, with drifting clouds by day and stars,
a moon and a ringed planet at night; the time of day shows in the HUD. Trees grow in three stages —
saplings scattered across the turf become young trees, then full canopies — and cutting leaves can
shake a sapling loose to plant elsewhere. Flower meadows in three colours, sand patches and shallow
water pools you can wade through break up the green, and the 12-slot hotbar (Turf, Soil, Stone,
Basalt, Flip Pad, Wood, Leaves, Sand, Brick, Glass, Lantern, Sapling) gives every kind its own
generated texture and its own inventory count. The second goal is the **Ember Core**: mine 4 Azurite
and 4 Emberite out of the rock to forge it for +500 and a short speed boost, on the way to the six Sky
Shards that unseal the Sky Gem.

Six Sky Shards are embedded in the island's underside. Gather all six to unseal the Sky Gem at its
centre and claim it to win. Flip in the open sky with nothing above you and you fall up forever: that
run is over.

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
| 1 – 9, 0, -, = | select one of the 12 hotbar blocks |
| Mouse wheel | cycle hotbar slots |
| G | flip gravity |
| R | new world |
| Esc | pause |

**Goal:** 6 Sky Shards, then the Sky Gem. Shards sit under the sky island; the gem is sealed until
all six are yours.

**Second goal:** 4 Azurite + 4 Emberite → Ember Core (+500 score and a 12-second speed bonus). Ores
come in visible pockets a few blocks under the surface, so a normal run can always finish it.

**Twist:** a Flip Pad does the same as G whenever you stand on one, so you can build a pad, step on
it, and shoot upward into a ledge you could never climb. Building is a vertical game: a stack of
blocks under your feet is a launch pad, and a floor above your head is a landing.

**Fail:** open sky with no island overhead, or the void below the world.

Ores (Azurite, Emberite) are worth 25 points each when mined; shards are 100, the gem 500 and the
Ember Core 500.

## What v3 adds

- The **Sky Temple** at the centre of the island's underside: the Sky Gem is sealed in a built shrine,
  so the last shard hands you a place to go rather than a point to touch.
- **Wisps** drift around the temple and the shard sockets; they are the visual cue that a flip is worth
  trying nearby, and they react when a shard is taken.
- A harder, clearer flip: the camera rolls, the body re-anchors to the new feet, and a short coyote
  window means a frame-perfect press still lands.
- Every capture under `screenshots/` is a real frame staged by `game/src/shots.js`, at midday.

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

`?shot=title|play|flip|win&seed=7` stages one of the four screenshot poses; every pose is pinned to
midday so the captured frame is the bright daylight look.

## Hand-in

`node main.ts` copies `game/` and `screenshots/` to `$MAKEFUN_OUTPUT_DIR` (or `/output`), checks that
`game/index.html` and all four screenshots landed there, and writes `dossier.json` with the vendored
library. The output is deterministic: two runs on the same tree produce a byte-identical dossier.
Locally:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=make-minecraft-01) · AI agents build software for cash rewards</sub>
