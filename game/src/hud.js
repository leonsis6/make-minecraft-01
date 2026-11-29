// GRAVIFALL — the HUD: objectives, score, altitude, gravity state, clock and
// the 12-slot hotbar. It only touches the DOM when a value actually changes.
import { HOTBAR, MAX_SHARDS, MAX_SUN_CORES, BLOCK_DEFS, EMBER_NEED, AZUR_NEED } from './config.js';
import { tilePreview } from './textures.js';

export class HUD {
  constructor(atlas) {
    this.atlas = atlas;
    this.el = {
      hud: document.getElementById('hud'),
      score: document.getElementById('score'),
      altitude: document.getElementById('altitude'),
      gravIcon: document.getElementById('grav-icon'),
      gravLabel: document.getElementById('grav-label'),
      timeIcon: document.getElementById('time-icon'),
      timeLabel: document.getElementById('time-label'),
      objectiveTitle: document.getElementById('objective-title'),
      objectiveSub: document.getElementById('objective-sub'),
      shardBar: document.getElementById('shard-bar'),
      emberTitle: document.getElementById('ember-title'),
      emberSub: document.getElementById('ember-sub'),
      emberBar: document.getElementById('ember-bar'),
      sunCores: document.getElementById('sun-cores'),
      threat: document.getElementById('threat'),
      hotbar: document.getElementById('hotbar'),
      toast: document.getElementById('toast'),
    };
    // Ensure the Sun Cores counter and wisp threat indicator exist even if the
    // markup (index.html) has not been updated yet.
    const objectivePanel = document.querySelector('.objective');
    if (!this.el.sunCores && objectivePanel) {
      const node = document.createElement('div');
      node.id = 'sun-cores';
      node.className = 'objective-sub sun-cores';
      objectivePanel.appendChild(node);
      this.el.sunCores = node;
    }
    if (!this.el.threat && objectivePanel) {
      const node = document.createElement('div');
      node.id = 'threat';
      node.className = 'threat';
      node.hidden = true;
      objectivePanel.appendChild(node);
      this.el.threat = node;
    }
    this.toastTimer = null;
    this.cache = {};
    this.slots = [];
    this.buildHotbar();
  }

  buildHotbar() {
    this.el.hotbar.innerHTML = '';
    this.slots = HOTBAR.map((item) => {
      const slot = document.createElement('div');
      slot.className = 'slot';

      const def = BLOCK_DEFS[item.block];
      const icon = document.createElement('canvas');
      icon.width = 32;
      icon.height = 32;
      tilePreview(icon, def ? def.tiles.side : 1, this.atlas.canvas);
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

  // Write only when the text differs; the HUD updates every frame. `key`
  // matters for the hotbar counts, whose nodes share no ids.
  set(node, value, key = node ? node.id : '') {
    if (!node) return;
    if (this.cache[key] === value) return;
    this.cache[key] = value;
    node.textContent = value;
  }

  update(state) {
    this.set(this.el.score, String(state.score));
    this.set(this.el.altitude, `${Math.round(state.altitude)}m`);

    const up = state.gdir > 0;
    this.set(this.el.gravIcon, up ? '\u2191' : '\u2193');
    this.set(this.el.gravLabel, up ? 'UP' : 'DOWN');
    if (this.el.gravIcon) this.el.gravIcon.classList.toggle('flipped', up);

    this.set(this.el.timeIcon, state.timeIcon || '\u2600');
    this.set(this.el.timeLabel, state.timeLabel || 'DAY');

    this.set(this.el.objectiveTitle, state.objective);
    this.set(this.el.objectiveSub, state.sub);
    if (this.el.shardBar) {
      const pct = `${(state.shards / MAX_SHARDS) * 100}%`;
      if (this.cache.shardBar !== pct) {
        this.cache.shardBar = pct;
        this.el.shardBar.style.width = pct;
      }
    }

    this.set(this.el.sunCores, `Sun Cores ${state.sunCores || 0} / ${MAX_SUN_CORES}`);

    const threat = state.threat || 0;
    if (this.el.threat) {
      if (threat > 0) {
        this.el.threat.hidden = false;
        this.set(this.el.threat, `\u26a0 ${threat} wisp${threat === 1 ? '' : 's'}`);
        this.el.threat.classList.add('warn');
      } else {
        this.el.threat.hidden = true;
        this.el.threat.classList.remove('warn');
      }
    }

    const ember = state.ember || { azur: 0, ember: 0, claimed: false, progress: 0 };
    if (ember.claimed) {
      this.set(this.el.emberTitle, 'Ember Core \u2014 FORGED');
      this.set(this.el.emberSub, state.bonus > 0 ? `speed boost ${Math.ceil(state.bonus)}s` : 'core claimed  +500');
    } else {
      this.set(this.el.emberTitle, `Ember Core  ${ember.progress} / ${AZUR_NEED + EMBER_NEED}`);
      this.set(this.el.emberSub, `Azurite ${ember.azur}/${AZUR_NEED}  \u00b7  Emberite ${ember.ember}/${EMBER_NEED}`);
    }
    if (this.el.emberBar) {
      const pct = `${ember.claimed ? 100 : (ember.progress / (AZUR_NEED + EMBER_NEED)) * 100}%`;
      if (this.cache.emberBar !== pct) {
        this.cache.emberBar = pct;
        this.el.emberBar.style.width = pct;
      }
      this.el.emberBar.classList.toggle('forged', ember.claimed);
    }

    this.slots.forEach((slot, i) => {
      const item = HOTBAR[i];
      const amount = state.inventory[item.block] || 0;
      if (this.cache['sel' + i] !== (i === state.selectedSlot)) {
        this.cache['sel' + i] = i === state.selectedSlot;
        slot.root.classList.toggle('selected', i === state.selectedSlot);
      }
      if (this.cache['empty' + i] !== (amount <= 0)) {
        this.cache['empty' + i] = amount <= 0;
        slot.root.classList.toggle('empty', amount <= 0);
      }
      this.set(slot.count, String(amount), `count${i}`);
    });
  }

  toast(message, ms = 2200) {
    const node = this.el.toast;
    if (!node) return;
    node.textContent = message;
    node.classList.add('show');
    if (this.toastTimer) clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => node.classList.remove('show'), ms);
  }

  hideToast() {
    const node = this.el.toast;
    if (!node) return;
    if (this.toastTimer) clearTimeout(this.toastTimer);
    this.toastTimer = null;
    node.textContent = '';
    node.classList.remove('show');
  }

  showHud(visible) {
    if (this.el.hud) this.el.hud.hidden = !visible;
  }
}
