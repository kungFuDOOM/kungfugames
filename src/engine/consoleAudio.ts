const STORAGE_KEY = 'kfg_console_sound';

// Warm Japanese arcade pentatonic scale across the 11 cartridge slots
const SLOT_SCALE_HZ = [
  329.63, // 01 E4
  369.99, // 02 F#4
  440.0,  // 03 A4
  493.88, // 04 B4
  554.37, // 05 C#5
  659.25, // 06 E5
  739.99, // 07 F#5
  880.0,  // 08 A5
  987.77, // 09 B5
  1108.73, // 10 C#6
  1318.51, // 11 E6
];

export class ConsoleAudio {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private enabled: boolean;
  private lastHoverAt = 0;
  private onPulse?: (strength: number) => void;

  constructor(onPulse?: (strength: number) => void) {
    this.enabled = this.readPreference();
    this.onPulse = onPulse;
  }

  private emitPulse(strength: number): void {
    if (this.onPulse) {
      this.onPulse(strength);
    }
  }

  private readPreference(): boolean {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved === 'off') return false;
      if (saved === 'on') return true;
    } catch {
      // Ignore storage access restrictions
    }
    return true;
  }

  private savePreference(): void {
    try {
      window.localStorage.setItem(STORAGE_KEY, this.enabled ? 'on' : 'off');
    } catch {
      // Ignore storage access restrictions
    }
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public toggle(): boolean {
    this.enabled = !this.enabled;
    this.savePreference();
    if (this.enabled) {
      this.ensureContext();
      this.playToggleOn();
    }
    return this.enabled;
  }

  /**
   * Call only from a user gesture handler (click, pointerdown, keydown).
   */
  public unlock(): void {
    if (!this.enabled) return;
    this.ensureContext();
  }

  private ensureContext(): AudioContext | null {
    if (!this.enabled) return null;
    if (typeof window === 'undefined') return null;

    if (!this.ctx) {
      const AudioCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtor) return null;
      try {
        this.ctx = new AudioCtor();
      } catch {
        return null;
      }
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {
        // Ignore autoplay rejection before first user gesture
      });
    }

    return this.ctx;
  }

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
    const length = Math.floor(ctx.sampleRate * 0.28);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.08 * white) / 1.08;
      data[i] = last * 2.6;
    }
    this.noiseBuffer = buffer;
    return buffer;
  }

  public playNavigate(direction: number, slotIndex = 0): void {
    this.emitPulse(0.85);
    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== 'running') return;

    const now = ctx.currentTime;
    const noteHz = SLOT_SCALE_HZ[((slotIndex % SLOT_SCALE_HZ.length) + SLOT_SCALE_HZ.length) % SLOT_SCALE_HZ.length];

    // 1. Tactile cartridge slot low mechanical thump
    const thump = ctx.createOscillator();
    const thumpGain = ctx.createGain();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(direction >= 0 ? 158 : 138, now);
    thump.frequency.exponentialRampToValueAtTime(52, now + 0.07);
    thumpGain.gain.setValueAtTime(0.0001, now);
    thumpGain.gain.linearRampToValueAtTime(0.11, now + 0.005);
    thumpGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.085);
    thump.connect(thumpGain);
    thumpGain.connect(ctx.destination);
    thump.start(now);
    thump.stop(now + 0.09);

    // 2. Precision hardware relay click (bandpass impulse)
    const clickSrc = ctx.createBufferSource();
    clickSrc.buffer = this.getNoiseBuffer(ctx);
    const clickFilter = ctx.createBiquadFilter();
    clickFilter.type = 'bandpass';
    clickFilter.frequency.setValueAtTime(direction >= 0 ? 2400 : 1850, now);
    clickFilter.Q.setValueAtTime(3.2, now);
    const clickGain = ctx.createGain();
    clickGain.gain.setValueAtTime(0.0001, now);
    clickGain.gain.linearRampToValueAtTime(0.065, now + 0.002);
    clickGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.022);
    clickSrc.connect(clickFilter);
    clickFilter.connect(clickGain);
    clickGain.connect(ctx.destination);
    clickSrc.start(now);
    clickSrc.stop(now + 0.028);

    // 3. Musical slot harmonic ping
    const ping = ctx.createOscillator();
    const pingGain = ctx.createGain();
    ping.type = 'triangle';
    ping.frequency.setValueAtTime(noteHz * (direction >= 0 ? 0.96 : 1.04), now + 0.006);
    ping.frequency.exponentialRampToValueAtTime(noteHz, now + 0.055);
    pingGain.gain.setValueAtTime(0.0001, now + 0.006);
    pingGain.gain.linearRampToValueAtTime(0.048, now + 0.014);
    pingGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
    ping.connect(pingGain);
    pingGain.connect(ctx.destination);
    ping.start(now + 0.006);
    ping.stop(now + 0.15);

    // 4. Subtle air sweep
    this.playWhoosh(ctx, direction);
  }

  private playWhoosh(ctx: AudioContext, direction: number): void {
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.getNoiseBuffer(ctx);

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.setValueAtTime(2.6, now);
    const startHz = direction >= 0 ? 320 : 1400;
    const endHz = direction >= 0 ? 1480 : 320;
    filter.frequency.setValueAtTime(startHz, now);
    filter.frequency.exponentialRampToValueAtTime(endHz, now + 0.18);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.032, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.2);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
    src.stop(now + 0.21);
  }

  public playHover(): void {
    const nowMs = performance.now();
    if (nowMs - this.lastHoverAt < 58) return;
    this.lastHoverAt = nowMs;
    this.emitPulse(0.32);

    const ctx = this.ctx;
    if (!this.enabled || !ctx || ctx.state !== 'running') return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1120, now);
    osc.frequency.exponentialRampToValueAtTime(1480, now + 0.022);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.015, now + 0.003);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.028);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.032);
  }

  public playVaultToggle(open: boolean): void {
    this.emitPulse(0.6);
    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== 'running') return;

    const now = ctx.currentTime;
    const freqs = open ? [440, 659.25] : [659.25, 440];
    freqs.forEach((hz, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const start = now + idx * 0.032;
      osc.frequency.setValueAtTime(hz, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(0.036, start + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.095);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.1);
    });
  }

  public playLaunch(): void {
    this.emitPulse(1.0);
    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== 'running') return;

    const now = ctx.currentTime;

    // Deep console engage sub-thump
    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(125, now);
    sub.frequency.exponentialRampToValueAtTime(42, now + 0.16);
    subGain.gain.setValueAtTime(0.0001, now);
    subGain.gain.linearRampToValueAtTime(0.14, now + 0.008);
    subGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
    sub.connect(subGain);
    subGain.connect(ctx.destination);
    sub.start(now);
    sub.stop(now + 0.24);

    // Shimmering arcade power-on chord (E major 9)
    const notes = [329.63, 493.88, 659.25, 739.99];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx === 0 ? 'triangle' : 'sine';
      const start = now + idx * 0.028;
      osc.frequency.setValueAtTime(freq, start);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.008, start + 0.34);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(0.056 / (idx * 0.45 + 1), start + 0.016);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.38);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.4);
    });
  }

  public playReturn(): void {
    this.emitPulse(0.65);
    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== 'running') return;

    const now = ctx.currentTime;
    const freqs = [659.25, 493.88, 369.99];
    freqs.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      const start = now + idx * 0.036;
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(0.038, start + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.13);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.14);
    });
  }

  private playToggleOn(): void {
    this.emitPulse(0.7);
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(587.33, now);
    osc.frequency.exponentialRampToValueAtTime(880, now + 0.068);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.052, now + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.1);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.11);
  }
}
