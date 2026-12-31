// Small Web Audio synth: every sound in Aurora House is generated in the browser.
export class SoundKit {
  constructor() {
    this.context = null;
    this.master = null;
    this.noiseBuffer = null;
    this.sweepSource = null;
    this.sweepGain = null;
    this.muted = false;
  }

  unlock() {
    if (this.context) {
      if (this.context.state === 'suspended') this.context.resume().catch(() => {});
      return;
    }
    try {
      const AudioCtor = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtor) return;
      this.context = new AudioCtor();
      this.master = this.context.createGain();
      this.master.gain.value = 0.24;
      this.master.connect(this.context.destination);
      const length = this.context.sampleRate * 2;
      this.noiseBuffer = this.context.createBuffer(1, length, this.context.sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
    } catch {
      this.context = null;
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.24;
    return this.muted;
  }

  tone(frequency, duration, options = {}) {
    if (!this.context || !this.master || this.muted) return;
    try {
      const now = this.context.currentTime + (options.delay ?? 0);
      const oscillator = this.context.createOscillator();
      const gain = this.context.createGain();
      oscillator.type = options.type ?? 'sine';
      oscillator.frequency.setValueAtTime(frequency, now);
      if (options.to) oscillator.frequency.exponentialRampToValueAtTime(Math.max(24, options.to), now + duration);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(options.gain ?? 0.18, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      oscillator.connect(gain);
      gain.connect(this.master);
      oscillator.start(now);
      oscillator.stop(now + duration + 0.03);
    } catch { /* audio is never allowed to stop play */ }
  }

  noise(duration, options = {}) {
    if (!this.context || !this.master || !this.noiseBuffer || this.muted) return;
    try {
      const now = this.context.currentTime + (options.delay ?? 0);
      const source = this.context.createBufferSource();
      source.buffer = this.noiseBuffer;
      const filter = this.context.createBiquadFilter();
      filter.type = options.filter ?? 'highpass';
      filter.frequency.value = options.frequency ?? 900;
      const gain = this.context.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(options.gain ?? 0.12, now + 0.014);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      source.connect(filter);
      filter.connect(gain);
      gain.connect(this.master);
      source.start(now);
      source.stop(now + duration + 0.03);
    } catch { /* optional polish */ }
  }

  playRelease(power) {
    this.tone(180 + power * 120, 0.28, { type: 'sawtooth', to: 72, gain: 0.12 });
    this.noise(0.34, { frequency: 780, gain: 0.07 + power * 0.07 });
  }

  playCollision(impact) {
    const weight = Math.min(1, impact / 240);
    this.tone(118, 0.15 + weight * 0.1, { type: 'triangle', to: 52, gain: 0.16 + weight * 0.2 });
    this.noise(0.08 + weight * 0.1, { frequency: 1300, gain: 0.08 + weight * 0.16 });
  }

  setSweep(active, effort = 1) {
    if (!this.context || !this.master || !this.noiseBuffer) return;
    try {
      if (!this.sweepSource) {
        const source = this.context.createBufferSource();
        source.buffer = this.noiseBuffer;
        source.loop = true;
        const filter = this.context.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = 1650;
        filter.Q.value = 0.7;
        const gain = this.context.createGain();
        gain.gain.value = 0;
        source.connect(filter);
        filter.connect(gain);
        gain.connect(this.master);
        source.start();
        this.sweepSource = source;
        this.sweepGain = gain;
      }
      const target = active && !this.muted ? 0.055 + effort * 0.07 : 0;
      this.sweepGain.gain.setTargetAtTime(target, this.context.currentTime, 0.045);
    } catch { /* optional polish */ }
  }

  playChime(kind = 'end') {
    const notes = kind === 'win' ? [523.25, 659.25, 783.99, 1046.5] : [392, 523.25, 659.25];
    notes.forEach((frequency, index) => {
      this.tone(frequency, kind === 'win' ? 0.9 : 0.6, { type: 'sine', gain: 0.13, delay: index * 0.11 });
    });
  }

  playHogCall() {
    this.tone(140, 0.22, { type: 'square', to: 95, gain: 0.09 });
  }
}
