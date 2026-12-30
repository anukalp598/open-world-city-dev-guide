/**
 * Lightweight zero-asset Web Audio API synthesizer for Indian street audio:
 * - Soft engine hum + rain ambience
 * - Spatialized Police Siren dual-tone whoop during pursuits
 * - Classic dual-tone Indian car horn (G key / Horn button)
 * - Subtle footsteps, grocery chime, and level-complete triad
 */
export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private engineOsc: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private rainGain: GainNode | null = null;
  private sirenOsc: OscillatorNode | null = null;
  private sirenGain: GainNode | null = null;
  private sirenPhase = 0;
  private muted = false;
  private initialized = false;

  public unlock(): void {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.45;
      this.masterGain.connect(this.ctx.destination);

      // Soft engine hum oscillator (low sawtooth through warm low-pass filter)
      this.engineOsc = this.ctx.createOscillator();
      this.engineOsc.type = 'sawtooth';
      this.engineOsc.frequency.value = 54;
      const engineFilter = this.ctx.createBiquadFilter();
      engineFilter.type = 'lowpass';
      engineFilter.frequency.value = 180;
      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0;
      this.engineOsc.connect(engineFilter);
      engineFilter.connect(this.engineGain);
      this.engineGain.connect(this.masterGain);
      this.engineOsc.start();

      // Police siren oscillator (smoothed triangle wave modulated in update)
      this.sirenOsc = this.ctx.createOscillator();
      this.sirenOsc.type = 'triangle';
      this.sirenOsc.frequency.value = 660;
      const sirenFilter = this.ctx.createBiquadFilter();
      sirenFilter.type = 'bandpass';
      sirenFilter.frequency.value = 880;
      sirenFilter.Q.value = 1.2;
      this.sirenGain = this.ctx.createGain();
      this.sirenGain.gain.value = 0;
      this.sirenOsc.connect(sirenFilter);
      sirenFilter.connect(this.sirenGain);
      this.sirenGain.connect(this.masterGain);
      this.sirenOsc.start();

      // Filtered pink-ish noise buffer for rain ambience
      const bufferSize = this.ctx.sampleRate * 2;
      const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const output = noiseBuffer.getChannelData(0);
      let lastOut = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        output[i] = (lastOut + 0.06 * white) / 1.06;
        lastOut = output[i];
        output[i] *= 2.4;
      }
      const rainSource = this.ctx.createBufferSource();
      rainSource.buffer = noiseBuffer;
      rainSource.loop = true;
      const rainFilter = this.ctx.createBiquadFilter();
      rainFilter.type = 'bandpass';
      rainFilter.frequency.value = 950;
      rainFilter.Q.value = 0.5;
      this.rainGain = this.ctx.createGain();
      this.rainGain.gain.value = 0;
      rainSource.connect(rainFilter);
      rainFilter.connect(this.rainGain);
      this.rainGain.connect(this.masterGain);
      rainSource.start();

      this.initialized = true;
    } catch {
      // Audio unavailable in headless / restricted environments
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.45, this.ctx.currentTime, 0.08);
    }
  }

  public update(
    isDriving: boolean,
    vehicleSpeedAbs: number,
    isRaining: boolean,
    policeActive = false,
    nearestPoliceDist = 999
  ): void {
    if (
      !this.initialized ||
      !this.ctx ||
      !this.engineGain ||
      !this.engineOsc ||
      !this.rainGain ||
      !this.sirenOsc ||
      !this.sirenGain
    ) {
      return;
    }
    const t = this.ctx.currentTime;
    if (isDriving && !this.muted) {
      const pitch = 52 + Math.min(vehicleSpeedAbs * 5.2, 115);
      this.engineOsc.frequency.setTargetAtTime(pitch, t, 0.09);
      const vol = 0.08 + Math.min(vehicleSpeedAbs / 18, 0.14);
      this.engineGain.gain.setTargetAtTime(vol, t, 0.1);
    } else {
      this.engineGain.gain.setTargetAtTime(0, t, 0.12);
    }

    const rainTarget = isRaining && !this.muted ? 0.22 : 0;
    this.rainGain.gain.setTargetAtTime(rainTarget, t, 0.25);

    // Dual-tone Indian police siren whoop scaled by distance
    if (policeActive && !this.muted) {
      this.sirenPhase += 0.11;
      const sweep = Math.sin(this.sirenPhase);
      const freq = 720 + sweep * 210;
      const proximity = Math.max(0.08, Math.min(1, 1 - nearestPoliceDist / 75));
      this.sirenOsc.frequency.setTargetAtTime(freq, t, 0.04);
      this.sirenGain.gain.setTargetAtTime(proximity * 0.12, t, 0.08);
    } else {
      this.sirenGain.gain.setTargetAtTime(0, t, 0.15);
    }
  }

  /** Classic dual-tone Indian car horn burst. */
  public playHorn(): void {
    if (!this.initialized || !this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    for (const freq of [410, 515]) {
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.value = freq;
      filter.type = 'lowpass';
      filter.frequency.value = 1400;
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.16, t + 0.02);
      g.gain.setValueAtTime(0.15, t + 0.22);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
      osc.connect(filter);
      filter.connect(g);
      g.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.36);
    }
  }

  /** Crisp ascending triad played on mission completion / level up. */
  public playLevelComplete(): void {
    if (!this.initialized || !this.ctx || !this.masterGain || this.muted) return;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    const t0 = this.ctx.currentTime;
    notes.forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      const st = t0 + idx * 0.08;
      g.gain.setValueAtTime(0.001, st);
      g.gain.linearRampToValueAtTime(0.18, st + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, st + 0.36);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(st);
      osc.stop(st + 0.38);
    });
  }

  /** Subtle grocery purchase coin sound. */
  public playCash(): void {
    if (!this.initialized || !this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    for (const [freq, off] of [[987.77, 0], [1318.51, 0.06]] as [number, number][]) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      g.gain.setValueAtTime(0.001, t + off);
      g.gain.linearRampToValueAtTime(0.14, t + off + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, t + off + 0.18);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t + off);
      osc.stop(t + off + 0.2);
    }
  }

  /** Soft muffled footstep thump. */
  public playFootstep(): void {
    if (!this.initialized || !this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(115, t);
    osc.frequency.exponentialRampToValueAtTime(52, t + 0.055);
    g.gain.setValueAtTime(0.06, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.065);
  }

  public dispose(): void {
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
    this.initialized = false;
  }
}
