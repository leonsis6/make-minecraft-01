// GRAVIFALL — boot: seed the world, drive the frame loop, sync the overlays.
import { buildGame } from './game.js';
import { createInput } from './input.js';
import { stageShot, STILL_INPUT } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 2147483647);

const canvas = document.getElementById('view');
const title = document.getElementById('title');
const pause = document.getElementById('pause');
const end = document.getElementById('end');
const endTitle = document.getElementById('end-title');
const endDetail = document.getElementById('end-detail');
const crosshair = document.getElementById('crosshair');

const game = buildGame(canvas, seed);

// ---------------------------------------------------------------- shot mode
// ?shot=title|play|flip|win poses one frame, paints it a few times and then
// raises window.__shotReady so the capture script knows the pixels are final.
if (shot) {
  stageShot(game, shot);
  const hudOn = shot !== 'title';
  game.hud.showHud(hudOn);
  game.refreshHud();
  title.hidden = shot !== 'title';
  pause.hidden = true;
  end.hidden = shot !== 'win';
  crosshair.hidden = !hudOn || shot === 'win';
  if (shot === 'win') {
    endTitle.textContent = 'You Claimed the Sky Gem';
    endDetail.textContent = `Score ${game.score} — 6 shards, Ember Core forged.`;
  }

  let painted = 0;
  function paintShot() {
    game.update(1 / 60, STILL_INPUT);
    game.render();
    painted += 1;
    if (painted < 3) {
      requestAnimationFrame(paintShot);
      return;
    }
    game.refreshHud();
    window.__shotReady = true;
  }
  requestAnimationFrame(paintShot);
} else {
  // ------------------------------------------------------------- live play
  const input = createInput(canvas);
  const STEP = 1 / 60;
  const MAX_FRAME = 0.25;
  let last = performance.now();
  let acc = 0;
  let shown = '';

  function syncScreens() {
    const key = `${game.state}|${input.isLocked()}`;
    if (key === shown) return;
    shown = key;

    title.hidden = game.state !== 'title';
    pause.hidden = game.state !== 'paused';
    const finished = game.state === 'won' || game.state === 'lost';
    end.hidden = !finished;
    crosshair.hidden = !(game.state === 'playing' && input.isLocked());

    if (!finished) return;
    if (game.state === 'won') {
      const master = game.sunCores >= 3;
      endTitle.textContent = master ? 'Master of the Sky' : 'You Claimed the Sky Gem';
      endDetail.textContent = master
        ? `Score ${game.score} — 6 shards, 3 Sun Cores, Ember Core forged.`
        : `Score ${game.score} — all 6 Sky Shards gathered. The summit is yours.`;
    } else {
      const why = game.player.pos.y > 0
        ? 'You flipped in open sky and fell up forever.'
        : 'You dropped into the void below the world.';
      endTitle.textContent = 'Lost to the Void';
      endDetail.textContent = `${why} Shards ${game.shards}/6 — score ${game.score}.`;
    }
  }

  // Pointer lock can be refused (embedded frames, headless capture); never throw.
  function lockPointer() {
    try {
      const pending = canvas.requestPointerLock();
      if (pending && typeof pending.catch === 'function') pending.catch(() => {});
    } catch { /* pointer lock unavailable */ }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    acc += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    while (acc >= STEP) {
      game.update(STEP, input);
      acc -= STEP;
    }
    game.render();
    syncScreens();
  }

  const startButton = document.getElementById('start-btn');
  if (startButton) {
    startButton.addEventListener('click', () => {
      game.beginPlay();
      lockPointer();
    });
  }

  const restartButton = document.getElementById('restart-btn');
  if (restartButton) {
    restartButton.addEventListener('click', () => {
      game.restart();
      lockPointer();
    });
  }

  // M toggles audio mute.
  window.addEventListener('keydown', (e) => {
    if (e.code !== 'KeyM') return;
    const muted = !game.audio.muted;
    game.audio.setMuted(muted);
    game.hud.toast(muted ? 'Muted' : 'Unmuted');
  });

  // Space/Enter starts from the title; the end card restarts on R or a click.
  window.addEventListener('keydown', (e) => {
    if (e.code !== 'Space' && e.code !== 'Enter') return;
    if (game.state === 'title') {
      game.beginPlay();
      lockPointer();
      e.preventDefault();
    } else if (game.state === 'won' || game.state === 'lost') {
      game.restart();
      lockPointer();
      e.preventDefault();
    }
  });

  document.addEventListener('pointerlockchange', () => {
    if (document.pointerLockElement !== canvas && game.state === 'playing') {
      game.state = 'paused';
    }
  });

  window.addEventListener('blur', () => {
    if (game.state === 'playing') game.state = 'paused';
  });

  syncScreens();
  requestAnimationFrame(frame);
}
