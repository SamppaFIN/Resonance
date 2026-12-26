// Ääni: soittajan sävel ja levyn oma sävel soivat yhtä aikaa. Kun ne ovat lähekkäin, niiden välinen huojunta kuuluu oikeasti.
export class Sound {
  constructor() { this.muted = false; this.ctx = null; }
  start() { // selain sallii äänen vasta kosketuksesta
    if (this.ctx) return this.ctx.resume();
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return undefined;
    const c = this.ctx = new C();
    this.out = c.createGain(); this.out.gain.value = this.muted ? 0 : 0.55;
    const limit = c.createDynamicsCompressor(); this.out.connect(limit).connect(c.destination);
    const len = c.sampleRate * 3.2, room = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = room.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3; }
    const echo = c.createConvolver(), wet = c.createGain(); echo.buffer = room; wet.gain.value = 0.35;
    this.bus = c.createGain(); this.bus.connect(this.out); this.bus.connect(echo).connect(wet).connect(this.out);
    this.player = this.voice(300); this.plate = this.voice(300); this.kept = [];
    document.addEventListener('visibilitychange', () => (document.hidden ? c.suspend() : c.resume()));
    return undefined;
  }
  voice(hz) {
    const c = this.ctx, gain = c.createGain(), oscs = [[1, 1], [2, 0.12], [0.5, 0.22]].map(([k, v]) => { const o = c.createOscillator(), g = c.createGain(); o.frequency.value = hz * k; g.gain.value = v; o.connect(g).connect(gain); o.start(); return [o, k]; });
    gain.gain.value = 0; gain.connect(this.bus); return { gain, oscs };
  }
  set(v, hz, level, glide = 0.05) {
    const t = this.ctx.currentTime; v.oscs.forEach(([o, k]) => o.frequency.setTargetAtTime(hz * k, t, glide));
    v.gain.gain.setTargetAtTime(level * (432 / hz) ** 0.8, t, 0.18); // korkeat sävelet kuuluvat herkemmin
  }
  update(s, breath) {
    if (!this.ctx) return;
    this.set(this.player, s.tone, s.held ? 0.13 * breath : 0);
    if (s.target) this.set(this.plate, s.target, s.held ? 0.13 * s.near * breath : 0, 0.01);
  }
  keep(hz) { if (!this.ctx) return; const v = this.voice(hz); this.set(v, hz, 0.022); this.kept.push(v); this.bell(hz); } // löydetty sävel jää soimaan
  bell(hz) {
    const c = this.ctx, t = c.currentTime;
    [[1, 0.16, 3.5], [2.76, 0.05, 1.8], [5.4, 0.025, 0.9]].forEach(([k, v, len]) => { const o = c.createOscillator(), g = c.createGain(); o.frequency.value = hz * k; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(g).connect(this.bus); o.start(t); o.stop(t + len + 0.1); });
  }
  clear(fade = 2) { if (!this.ctx) return; const t = this.ctx.currentTime; for (const v of this.kept) { v.gain.gain.setTargetAtTime(0, t, fade / 3); v.oscs.forEach(([o]) => o.stop(t + fade * 2)); } this.kept = []; }
  mute(on) { this.muted = on; if (this.ctx) this.out.gain.setTargetAtTime(on ? 0 : 0.55, this.ctx.currentTime, 0.08); }
}
