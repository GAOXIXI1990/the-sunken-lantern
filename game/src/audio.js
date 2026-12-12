// All sound is synthesised with WebAudio: no audio files, nothing to load.
// A low temple drone underfoot, soft steps, a chime for ember, a sting when
// a wraith finds you, and a small arpeggio when the door finally opens.

export class LanternAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.droneGain = null;
  }

  ensure() {
    if (this.ctx) { if (this.ctx.state === "suspended") this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.5;
    this.master.connect(this.ctx.destination);
    this.startDrone();
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }

  startDrone() {
    const ctx = this.ctx;
    this.droneGain = ctx.createGain();
    this.droneGain.gain.value = 0.035;
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass"; filter.frequency.value = 320;
    for (const freq of [55, 82.5, 110.3]) {
      const osc = ctx.createOscillator();
      osc.type = "sine"; osc.frequency.value = freq;
      osc.connect(filter); osc.start();
    }
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.07;
    const lfoGain = ctx.createGain(); lfoGain.gain.value = 90;
    lfo.connect(lfoGain); lfoGain.connect(filter.frequency); lfo.start();
    filter.connect(this.droneGain); this.droneGain.connect(this.master);
  }

  tone(freq, { type = "sine", dur = 0.25, gain = 0.16, slide = 0, delay = 0 } = {}) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type; osc.frequency.setValueAtTime(freq, t0);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g); g.connect(this.master);
    osc.start(t0); osc.stop(t0 + dur + 0.05);
  }

  step(sprinting) { this.tone(sprinting ? 150 : 120, { type: "triangle", dur: 0.07, gain: 0.045, slide: -40 }); }
  bump() { this.tone(84, { type: "square", dur: 0.09, gain: 0.05, slide: -25 }); }
  shard() { this.tone(1320, { dur: 0.18, gain: 0.09 }); this.tone(1980, { dur: 0.24, gain: 0.06, delay: 0.05 }); }
  oil() { this.tone(520, { type: "triangle", dur: 0.3, gain: 0.1, slide: 260 }); }
  key() { for (const [i, f] of [784, 988, 1319].entries()) this.tone(f, { dur: 0.34, gain: 0.11, delay: i * 0.09 }); }
  locked() { this.tone(196, { type: "square", dur: 0.16, gain: 0.07 }); this.tone(147, { type: "square", dur: 0.22, gain: 0.07, delay: 0.13 }); }
  sting() { this.tone(880, { type: "sawtooth", dur: 0.5, gain: 0.13, slide: -620 }); this.tone(110, { type: "sawtooth", dur: 0.55, gain: 0.1, slide: -40 }); }
  doorOpen() { for (const [i, f] of [392, 523, 659, 784].entries()) this.tone(f, { type: "triangle", dur: 0.5, gain: 0.12, delay: i * 0.11 }); }
  win() { for (const [i, f] of [523, 659, 784, 1047, 1319].entries()) this.tone(f, { dur: 0.55, gain: 0.12, delay: i * 0.13 }); }
  lose() { for (const [i, f] of [330, 262, 196, 147].entries()) this.tone(f, { type: "triangle", dur: 0.6, gain: 0.11, delay: i * 0.18 }); }
}
