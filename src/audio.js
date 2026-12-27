// Synthesised engine, crash and horn. No sound files.
export class Audio {
  start() {
    if (this.ctx) return this.ctx.resume();
    const c = (this.ctx = new AudioContext());
    this.out = c.createGain(); this.out.gain.value = 0.5; this.out.connect(c.destination);
    this.gain = c.createGain(); this.gain.gain.value = 0;
    this.filter = c.createBiquadFilter(); this.filter.type = 'lowpass'; this.filter.frequency.value = 400;
    this.osc = [['sawtooth', 1], ['square', 0.5], ['sawtooth', 1.503]].map(([type, ratio]) => { const o = c.createOscillator(); o.type = type; o.ratio = ratio; o.connect(this.filter); o.start(); return o; });
    this.filter.connect(this.gain).connect(this.out);
    const b = (this.noise = c.createBuffer(1, c.sampleRate, c.sampleRate)), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }

  engine(on, speed, throttle, top) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, v = Math.abs(speed), gears = 5, span = top / gears, gear = Math.min(Math.floor(v / span), gears - 1), rev = 0.25 + 0.75 * ((v - gear * span) / span) * (gear ? 0.7 : 1) + (gear ? 0.2 : 0);
    for (const o of this.osc) o.frequency.setTargetAtTime((34 + rev * 92) * o.ratio, t, 0.07);
    this.filter.frequency.setTargetAtTime(220 + rev * 700 + (throttle ? 500 : 0), t, 0.1);
    this.gain.gain.setTargetAtTime(on ? 0.05 + rev * 0.05 + (throttle ? 0.05 : 0) : 0, t, 0.12);
  }

  burst(freq, gain, len) {
    if (!this.ctx) return;
    const c = this.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noise; f.type = 'lowpass'; f.frequency.value = freq;
    g.gain.setValueAtTime(gain, c.currentTime); g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + len);
    s.connect(f).connect(g).connect(this.out); s.start(0, Math.random() * 0.5, len);
  }
  thud(power) { this.burst(500, 0.25 + power, 0.35); }
  door() { this.burst(260, 0.6, 0.16); }

  horn(on) {
    if (!this.ctx || !!this.hornNodes === on) return;
    if (!on) { this.hornNodes.forEach((o) => o.stop()); this.hornNodes = null; return; }
    this.hornNodes = [415, 520].map((f) => { const o = this.ctx.createOscillator(), g = this.ctx.createGain(); o.type = 'square'; o.frequency.value = f; g.gain.value = 0.06; o.connect(g).connect(this.out); o.start(); return o; });
  }
}
