// GRAVIFALL — procedural sound. Every tone is synthesised with WebAudio, so
// the game ships with no audio files at all.
export class AudioBus {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.ambient = null;
    this.noteIndex = 0;
  }

  ensure() {
    if (this.ctx) {
      // Browsers create the context suspended until a user gesture; resume it
      // so the first sound after a click is not swallowed.
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    this.ctx = new Ctx();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.34;
    this.master.connect(this.ctx.destination);
  }

  tone(from, to, dur, type, gain, delay = 0) {
    const c = this.ctx;
    if (!c) return;
    const t = c.currentTime + delay;
    const osc = c.createOscillator();
    const env = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, t);
    if (to !== from) osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
    env.gain.setValueAtTime(gain, t);
    env.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    osc.connect(env);
    env.connect(this.master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  noise(dur, cutoff, gain) {
    const c = this.ctx;
    if (!c) return;
    const frames = Math.max(1, Math.floor(c.sampleRate * dur));
    const buf = c.createBuffer(1, frames, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < frames; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / frames);
    const src = c.createBufferSource();
    src.buffer = buf;
    const filter = c.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    const env = c.createGain();
    env.gain.value = gain;
    src.connect(filter);
    filter.connect(env);
    env.connect(this.master);
    src.start(c.currentTime);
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
      case 'core':
        // forge: a low struck anvil plus a rising shimmer
        this.tone(140, 70, 0.5, 'square', 0.2);
        this.noise(0.25, 900, 0.18);
        [392, 523, 698, 880, 1174].forEach((f, i) => this.tone(f, f, 0.35, 'triangle', 0.11, 0.08 + i * 0.07));
        break;
      case 'lose':
        this.tone(430, 70, 0.75, 'sawtooth', 0.22);
        this.noise(0.5, 200, 0.12);
        break;
      case 'deny':
        this.tone(150, 120, 0.12, 'square', 0.1);
        break;
      case 'ui':
        this.tone(460, 460, 0.09, 'sine', 0.1);
        break;
      default:
        break;
    }
  }

  // Ambient arpeggio: a slow five-note loop under the play space.
  startAmbient() {
    this.ensure();
    if (!this.ctx || this.ambient) return;
    const notes = [196, 246.94, 293.66, 392, 349.23, 293.66];
    this.ambient = setInterval(() => {
      if (this.muted || !this.ctx) return;
      const c = this.ctx;
      const t = c.currentTime;
      const f = notes[this.noteIndex % notes.length];
      this.noteIndex += 1;
      const osc = c.createOscillator();
      const env = c.createGain();
      osc.type = 'sine';
      osc.frequency.value = f;
      env.gain.setValueAtTime(0.0001, t);
      env.gain.linearRampToValueAtTime(0.042, t + 0.22);
      env.gain.exponentialRampToValueAtTime(0.0004, t + 1.05);
      osc.connect(env);
      env.connect(this.master);
      osc.start(t);
      osc.stop(t + 1.1);
    }, 1150);
  }

  stopAmbient() {
    if (this.ambient) {
      clearInterval(this.ambient);
      this.ambient = null;
    }
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master) this.master.gain.value = muted ? 0 : 0.34;
  }
}
