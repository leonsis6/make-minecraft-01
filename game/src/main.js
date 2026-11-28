// GRAVIFALL — boot: build the game, drive the frame loop, sync the screens.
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

if (shot) {
  // Screenshot mode: pose one frame, paint it twice, then report the canvas is ready.
  stageShot(game, shot);
  const hudOn = shot !== 'title';
  game.hud.showHud(hudOn);
  game.refreshHud();
  title.hidden = shot !== 'title';
  pause.hidden = true;
  end.hidden = shot !== 'win';
  crosshair.hidden = !hudOn;
  if (shot === 'win') {
    endTitle.textContent = 'You Claimed the Sky Gem';
    endDetail.textContent = `Score ${game.score} — all 6 Sky Shards gathered.`;
  }
  let painted = 0;
  function paint() {
    game.update(1 / 60, STILL_INPUT);
    game.render();
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
} else {
  const input = createInput(canvas);
  let last = performance.now();
  let acc = 0;
  const STEP = 1 / 60;
  const MAX_FRAME = 0.25;

  // Overlay state lives here so the DOM only changes when the state does.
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

    if (finished) {
      if (game.state === 'won') {
        endTitle.textContent = 'You Claimed the Sky Gem';
        endDetail.textContent = `Score ${game.score} — all 6 shards gathered. The summit is yours.`;
      } else {
        const why = game.player.pos.y > 0 ? 'You fell up into the open sky.' : 'You dropped into the void.';
        endTitle.textContent = 'Lost to the Void';
        endDetail.textContent = `${why} Shards ${game.shards}/6 — score ${game.score}.`;
      }
    }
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
      canvas.requestPointerLock();
    });
  }

  const restartButton = document.getElementById('restart-btn');
  if (restartButton) {
    restartButton.addEventListener('click', () => {
      game.restart();
      canvas.requestPointerLock();
    });
  }

  // Space/Enter on the title and end screens doubles as the button.
  window.addEventListener('keydown', (e) => {
    if (e.code !== 'Space' && e.code !== 'Enter') return;
    if (game.state === 'title') {
      game.beginPlay();
      canvas.requestPointerLock();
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