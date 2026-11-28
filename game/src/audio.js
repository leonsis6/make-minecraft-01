// GRAVIFALL — procedural audio through WebAudio (no sample files).
export class AudioBus {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.ambientTimer = null;
    this.note = 0;
  }

  ensure() {
    if (this.ctx) return;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    this.ctx = new Ctx();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.34;
    this.master.connect(this.ctx.destination);
  }

  tone(freq, endFreq, dur, type, gain, delay = 0) {
    const c = this.ctx;
    const t = c.currentTime + delay;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (endFreq !== freq) o.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t + dur);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    o.connect(g);
    g.connect(this.master);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  noise(dur, cutoff, gain) {
    const c = this.ctx;
    const t = c.currentTime;
    const frames = Math.floor(c.sampleRate * dur);
    const buf = c.createBuffer(1, frames, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < frames; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / frames);
    }
    const src = c.createBufferSource();
    src.buffer = buf;
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = cutoff;
    const g = c.createGain();
    g.gain.value = gain;
    src.connect(lp);
    lp.connect(g);
    g.connect(this.master);
    src.start(t);
  }

  play(name) {
    if (this.muted) return;
    this.ensure();
    if (!this.ctx) return;

    switch (name) {
      case 'break':
        this.tone(190, 62, 0.13, 'square', 0.15);
        this.noise(0.09, 340, 0.2);
        break;
      case 'place':
        this.tone(330, 540, 0.09, 'triangle', 0.16);
        break;
      case 'flip':
        this.tone(200, 880, 0.36, 'sawtooth', 0.14);
        this.tone(420, 1200, 0.3, 'sine', 0.07, 0.04);
        break;
      case 'shard':
        this.tone(680, 1020, 0.16, 'sine', 0.2);
        this.tone(1020, 1360, 0.14, 'sine', 0.12, 0.05);
        break;
      case 'gem':
        [523, 659, 784, 1046].forEach((f, i) => this.tone(f, f, 0.4, 'sine', 0.16, i * 0.1));
        break;
      case 'lose':
        this.tone(430, 70, 0.75, 'sawtooth', 0.22);
        this.noise(0.5, 200, 0.12);
        break;
      case 'ui':
        this.tone(460, 460, 0.09, 'sine', 0.1);
        break;
      case 'deny':
        this.tone(150, 120, 0.12, 'square', 0.1);
        break;
      default:
        break;
    }
  }

  startAmbient() {
    this.ensure();
    if (!this.ctx || this.ambientTimer) return;
    const notes = [196, 246.94, 293.66, 392, 349.23];
    this.ambientTimer = setInterval(() => {
      if (this.muted || !this.ctx) return;
      const f = notes[this.note % notes.length];
      this.note++;
      const c = this.ctx;
      const t = c.currentTime;
      const o = c.createOscillator();
      const g = c.createGain();
      o.type = 'sine';
      o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.045, t + 0.2);
      g.gain.exponentialRampToValueAtTime(0.0005, t + 1.0);
      o.connect(g);
      g.connect(this.master);
      o.start(t);
      o.stop(t + 1.05);
    }, 1150);
  }

  stopAmbient() {
    if (this.ambientTimer) {
      clearInterval(this.ambientTimer);
      this.ambientTimer = null;
    }
  }

  setMuted(m) {
    this.muted = m;
    if (this.master) this.master.gain.value = m ? 0 : 0.34;
  }
}