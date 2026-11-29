// This entrypoint was authored for GRAVIFALL.
// Hand-in for GRAVIFALL v2 (Node 22+, standard library only).
//
// The game itself is this directory's game/ folder: plain static files that a
// desktop browser loads offline (index.html plus its ES modules, Three.js
// vendored under game/vendor/, no network request of any kind). This program
// copies game/ and screenshots/ beside it into /output (or $MAKEFUN_OUTPUT_DIR)
// and writes dossier.json there with the vendored make.fun dossier library: the
// Game block plus the source text and the screenshot bytes the judge reads.
//
// v2 keeps the gravity flip and adds the systems the screenshots show off: a
// 4-minute day/night cycle with a travelling sun and a moon, growing trees in
// three stages, water pools and flower meadows, a 12-slot build palette and a
// second goal — forge the Ember Core from 4 Azurite + 4 Emberite.
//
// Serve it locally with `node serve.ts`, then open http://localhost:8080.
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const MAX_SCREENSHOT_BYTES = 262144;

function validateJpeg(buf: Buffer, name: string): void {
  if (buf.length < 2 || buf[0] !== 0xff || buf[1] !== 0xd8 || buf[buf.length - 2] !== 0xff || buf[buf.length - 1] !== 0xd9) {
    throw new Error(`invalid JPEG: ${name}`);
  }
}

// A hand-in must be reproducible: start from an empty output directory so a
// stale file from an earlier run can never leak into this one.
mkdirSync(out, { recursive: true });
rmSync(join(out, 'game'), { recursive: true, force: true });
rmSync(join(out, 'screenshots'), { recursive: true, force: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });

const shotsDir = join(here, 'screenshots');
if (existsSync(shotsDir)) {
  const files = readdirSync(shotsDir).filter((f) => !f.startsWith('.'));
  for (const f of files) {
    const path = join(shotsDir, f);
    const stats = statSync(path);
    if (!stats.isFile()) continue;
    if (stats.size > MAX_SCREENSHOT_BYTES) {
      throw new Error(`screenshot over 256 KiB: ${f} (${stats.size} bytes)`);
    }
    validateJpeg(readFileSync(path), f);
  }
}
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(shotsDir)) cpSync(shotsDir, join(out, 'screenshots'), { recursive: true });

// The scorer's own caps (reference/gate.json): only text_max_bytes shapes the bytes; the others refuse an entry the
// scorer would refuse (more than 4 screenshots or one over 256 KiB; more than 993 files in game/ or 48 MiB of game
// files, in all, or a path under game/ over 1000 bytes: game/ counts beside /output's own 1000-entry cap, its
// screenshots/ and dossier.json).
writeFileSync(
  join(out, 'dossier.json'),
  buildDossier(out, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  }),
);
// A quiet sanity report: the hand-in is only valid if the playable entry and
// all four captured frames landed in /output. Fail loudly rather than hand the
// judge a folder that opens to a blank page.
for (const required of ['game/index.html', 'game/style.css', 'game/src/main.js']) {
  if (!existsSync(join(out, required))) throw new Error(`missing from output: ${required}`);
}
const copiedShots = readdirSync(join(out, 'screenshots')).filter((f) => /^\d-.*\.jpg$/.test(f));
if (copiedShots.length !== 4) {
  throw new Error(`expected 4 screenshots, found ${copiedShots.length}`);
}
console.log(`GRAVIFALL handed in to ${out} (${copiedShots.length} screenshots, dossier.json written)`);
