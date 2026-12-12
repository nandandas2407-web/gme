// Tiny WebAudio synth — engine, siren, pickups, jingles. No audio files needed.
export class SoundFX {
  constructor() { this.ctx = null; this.enabled = true; this.engineOsc = null; this.engineGain = null; this.sirenOsc = null; this.sirenGain = null; }
  init() {
    if (this.ctx) return;
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      // engine: sawtooth through lowpass
      this.engineOsc = this.ctx.createOscillator(); this.engineOsc.type = 'sawtooth'; this.engineOsc.frequency.value = 60;
      this.engineGain = this.ctx.createGain(); this.engineGain.gain.value = 0;
      const filt = this.ctx.createBiquadFilter(); filt.type = 'lowpass'; filt.frequency.value = 500;
      this.engineOsc.connect(filt); filt.connect(this.engineGain); this.engineGain.connect(this.ctx.destination);
      this.engineOsc.start();
      // siren: square two-tone via LFO
      this.sirenOsc = this.ctx.createOscillator(); this.sirenOsc.type = 'square'; this.sirenOsc.frequency.value = 700;
      this.sirenGain = this.ctx.createGain(); this.sirenGain.gain.value = 0;
      const lfo = this.ctx.createOscillator(); lfo.frequency.value = 2.2;
      const lfoGain = this.ctx.createGain(); lfoGain.gain.value = 180;
      lfo.connect(lfoGain); lfoGain.connect(this.sirenOsc.frequency);
      this.sirenOsc.connect(this.sirenGain); this.sirenGain.connect(this.ctx.destination);
      this.sirenOsc.start(); lfo.start();
    } catch (e) { /* audio unsupported */ }
  }
  setEnabled(on) { this.enabled = on; if (!on) { this.setEngine(0); this.setSiren(false); } }
  setEngine(speed01) {
    if (!this.ctx || !this.enabled) return;
    const t = this.ctx.currentTime;
    this.engineGain.gain.setTargetAtTime(Math.min(0.12, speed01 * 0.12), t, 0.1);
    this.engineOsc.frequency.setTargetAtTime(55 + speed01 * 220, t, 0.1);
  }
  setSiren(on) {
    if (!this.ctx) return;
    this.sirenGain.gain.setTargetAtTime(on && this.enabled ? 0.035 : 0, this.ctx.currentTime, 0.3);
  }
  blip(freq = 880, dur = 0.12, type = 'sine', vol = 0.15) {
    if (!this.ctx || !this.enabled) return;
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(vol, this.ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + dur);
    o.connect(g); g.connect(this.ctx.destination); o.start(); o.stop(this.ctx.currentTime + dur);
  }
  pickup() { this.blip(990, .1); setTimeout(() => this.blip(1320, .14), 70); }
  cash() { [660, 880, 1100, 1320].forEach((f, i) => setTimeout(() => this.blip(f, .12, 'triangle', .18), i * 70)); }
  jingle() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => this.blip(f, .22, 'triangle', .2), i * 110)); }
  talk() { this.blip(440 + Math.random() * 220, .05, 'square', .05); }
  thud() { this.blip(90, .25, 'sawtooth', .25); }
  jump() { this.blip(300, .12, 'sine', .1); }
}
