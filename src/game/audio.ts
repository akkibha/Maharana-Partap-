// Authentic Rajasthani Folk-Inspired Web Audio Synthesizer (Nagada drums, drone, steel combat SFX)
class MewarAudioEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private drumTimer: number | null = null;
  private beatStep = 0;

  setMuted(mute: boolean) {
    this.muted = mute;
    if (mute) this.stopWarDrums();
  }

  isMuted(): boolean {
    return this.muted;
  }

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private playDrum(freqStart: number, freqEnd: number, duration: number, gainVal: number) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(freqEnd, now + duration);
    gain.gain.setValueAtTime(gainVal, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  private playNoise(duration: number, filterFreq: number, gainVal: number) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const bufferSize = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    filter.Q.value = 1.4;
    const gain = ctx.createGain();
    const now = ctx.currentTime;
    gain.gain.setValueAtTime(gainVal, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
  }

  // Nagada / Dholak rhythmic war beat loop
  startWarDrums(intense = false) {
    this.stopWarDrums();
    if (this.muted) return;
    const stepMs = intense ? 175 : 225;
    this.beatStep = 0;
    this.drumTimer = window.setInterval(() => {
      if (this.muted) return;
      const s = this.beatStep % 8;
      if (s === 0) this.playDrum(115, 42, 0.24, 0.14);
      else if (s === 2) this.playDrum(190, 95, 0.1, 0.06);
      else if (s === 3) this.playDrum(125, 48, 0.18, 0.11);
      else if (s === 4) this.playDrum(210, 105, 0.11, 0.08);
      else if (s === 6) this.playDrum(112, 40, 0.2, 0.12);
      else if (s === 7 && intense) this.playNoise(0.07, 1800, 0.045);
      this.beatStep++;
    }, stepMs);
  }

  stopWarDrums() {
    if (this.drumTimer !== null) {
      window.clearInterval(this.drumTimer);
      this.drumTimer = null;
    }
  }

  playSwordSlash() {
    this.playNoise(0.14, 2400, 0.12);
    this.playDrum(420, 160, 0.09, 0.05);
  }

  playSpearThrow() {
    this.playNoise(0.22, 1600, 0.11);
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(190, now + 0.18);
    g.gain.setValueAtTime(0.04, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.22);
  }

  playKatarDash() {
    this.playNoise(0.16, 3600, 0.13);
    this.playDrum(280, 75, 0.14, 0.1);
  }

  playHit(crit = false) {
    this.playDrum(crit ? 220 : 165, 50, crit ? 0.18 : 0.1, crit ? 0.16 : 0.1);
    this.playNoise(0.08, crit ? 3200 : 1900, crit ? 0.14 : 0.09);
  }

  playParry() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [880, 1320].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.08, now + 0.26);
      gain.gain.setValueAtTime(0.11 - i * 0.04, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.36);
    });
  }

  playJump() {
    this.playDrum(95, 165, 0.12, 0.08);
  }

  playHoofbeat(heavy = false) {
    // Muffled dry earth hoof strike alternating slightly in pitch for natural gallop cadence
    const base = heavy ? 86 : 108 + (Math.random() - 0.5) * 14;
    this.playDrum(base, 36, 0.065, heavy ? 0.065 : 0.042);
    this.playNoise(0.04, 520 + Math.random() * 180, heavy ? 0.032 : 0.02);
  }

  playSteelClash() {
    this.playNoise(0.09, 3400 + Math.random() * 600, 0.12);
    this.playDrum(640, 240, 0.08, 0.05);
  }

  playPlayerHurt() {
    this.playDrum(150, 42, 0.2, 0.15);
    this.playNoise(0.12, 700, 0.09);
  }

  playVictoryFanfare() {
    this.stopWarDrums();
    const ctx = this.ensureContext();
    if (!ctx) return;
    // Shankh / Shehnai heroic ascending notes (Raag Yaman-style triumph)
    const notes = [293.66, 369.99, 440, 587.33];
    notes.forEach((freq, idx) => {
      const now = ctx.currentTime + idx * 0.14;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.11, now + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.58);
    });
  }

  playCowrieRoll() {
    for (let i = 0; i < 4; i++) {
      window.setTimeout(() => this.playNoise(0.045, 2900 + i * 350, 0.06), i * 55);
    }
  }

  playBoardMove() {
    this.playDrum(310, 220, 0.07, 0.07);
  }
}

export const mewarAudio = new MewarAudioEngine();
