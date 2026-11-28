// GRAVIFALL — HUD: objective, score, altitude, gravity state, hotbar.
import { HOTBAR, MAX_SHARDS } from './config.js';
import { tilePreview } from './textures.js';

const SIDE_TILE = { 1: 1, 2: 2, 3: 3, 4: 4, 7: 8 };

export class HUD {
  constructor(atlas) {
    this.atlas = atlas;
    this.el = {
      hud: document.getElementById('hud'),
      score: document.getElementById('score'),
      altitude: document.getElementById('altitude'),
      gravIcon: document.getElementById('grav-icon'),
      gravLabel: document.getElementById('grav-label'),
      objectiveTitle: document.getElementById('objective-title'),
      objectiveSub: document.getElementById('objective-sub'),
      shardBar: document.getElementById('shard-bar'),
      hotbar: document.getElementById('hotbar'),
      toast: document.getElementById('toast'),
    };
    this.toastTimer = null;
    this.slots = [];
    this.buildHotbar();
  }

  buildHotbar() {
    this.el.hotbar.innerHTML = '';
    this.slots = HOTBAR.map((item, index) => {
      const slot = document.createElement('div');
      slot.className = 'slot';

      const icon = document.createElement('canvas');
      icon.width = 32;
      icon.height = 32;
      tilePreview(icon, SIDE_TILE[item.block] ?? 1, this.atlas.canvas);
      slot.appendChild(icon);

      const name = document.createElement('div');
      name.className = 'slot-name';
      name.textContent = item.label;
      slot.appendChild(name);

      const count = document.createElement('div');
      count.className = 'slot-count';
      count.textContent = '0';
      slot.appendChild(count);

      const key = document.createElement('div');
      key.className = 'slot-key';
      key.textContent = item.key;
      slot.appendChild(key);

      this.el.hotbar.appendChild(slot);
      return { root: slot, count };
    });
  }

  update(state) {
    this.el.score.textContent = state.score;
    this.el.altitude.textContent = `${Math.round(state.altitude)}m`;

    if (state.gdir < 0) {
      this.el.gravIcon.textContent = '↓';
      this.el.gravLabel.textContent = 'DOWN';
    } else {
      this.el.gravIcon.textContent = '↑';
      this.el.gravLabel.textContent = 'UP';
    }

    this.el.objectiveTitle.textContent = state.objective;
    this.el.objectiveSub.textContent = state.sub;
    this.el.shardBar.style.width = `${(state.shards / MAX_SHARDS) * 100}%`;

    this.slots.forEach((slot, i) => {
      const item = HOTBAR[i];
      const amount = state.inventory[item.block] || 0;
      slot.root.classList.toggle('selected', i === state.selectedSlot);
      slot.root.classList.toggle('empty', amount <= 0);
      slot.count.textContent = amount;
    });
  }

  toast(message, ms = 2200) {
    const node = this.el.toast;
    node.textContent = message;
    node.classList.add('show');
    if (this.toastTimer) clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => node.classList.remove('show'), ms);
  }

  showHud(visible) {
    this.el.hud.hidden = !visible;
  }
}