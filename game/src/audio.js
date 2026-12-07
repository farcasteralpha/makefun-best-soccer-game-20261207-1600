// audio.js — one job: every sound in the game, synthesized with WebAudio.
// No audio files exist: kick thumps, whistles and crowd cheers are built
// from oscillators and filtered noise at run time.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.cheerGain = null;
    this.cheerTimer = 0;
  }

  ensure() {
    // Browsers only let audio start after a gesture; call this from input.
    if (!this.ctx) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        this.ctx = new AC();
      } catch (e) {
        this.ctx = null;
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.cheerGain) this.cheerGain.gain.value = 0;
    return this.muted;
  }

  _tone(freq, dur, type, vol, slideTo) {
    if (!this.ctx || this.muted) return;
    try {
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, t);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
      gain.gain.setValueAtTime(vol, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.connect(gain).connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    } catch (e) { /* sound is decoration; never break the game */ }
  }

  _noise(dur, vol, lowFreq) {
    if (!this.ctx || this.muted) return;
    try {
      const t = this.ctx.currentTime;
      const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = lowFreq || 900;
      filter.Q.value = 0.6;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(vol, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
      src.connect(filter).connect(gain).connect(this.ctx.destination);
      src.start(t);
    } catch (e) { /* decoration only */ }
  }

  click() { this._tone(660, 0.06, 'triangle', 0.12); }
  kick(power) { this._tone(150, 0.09, 'sine', 0.25 + 0.2 * (power || 0.5), 55); this._noise(0.05, 0.1, 500); }
  pass() { this._tone(220, 0.07, 'sine', 0.16, 120); }
  bounce() { this._tone(120, 0.05, 'sine', 0.1, 70); }
  post() { this._tone(1180, 0.22, 'triangle', 0.16, 900); }
  whistle(blasts) {
    if (!this.ctx || this.muted) return;
    const n = blasts || 1;
    for (let i = 0; i < n; i++) {
      setTimeout(() => this._tone(2350, 0.28, 'square', 0.07), i * 340);
    }
  }
  cheer(seconds) {
    // A crowd roar: several seconds of band-passed noise, swelling then fading.
    if (!this.ctx || this.muted) return;
    this._noise(seconds || 2.2, 0.32, 800);
    this._noise((seconds || 2.2) * 0.7, 0.2, 1400);
    setTimeout(() => this._tone(523, 0.5, 'triangle', 0.05, 784), 120);
  }
  goalHorn() {
    this._tone(196, 0.7, 'sawtooth', 0.1, 196);
    this._tone(294, 0.7, 'sawtooth', 0.08, 294);
    this.cheer(2.6);
  }
}
