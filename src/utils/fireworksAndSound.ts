interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  alpha: number;
  decay: number;
  size: number;
  color: string;
  trailX: number;
  trailY: number;
  sparkle: boolean;
}

class FireworksAndSoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private canvas: HTMLCanvasElement | null = null;
  private canvasCtx: CanvasRenderingContext2D | null = null;
  private particles: Particle[] = [];
  private rafId: number | null = null;

  public setMuted(muted: boolean): void {
    this.muted = muted;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  private getAudioContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  /**
   * Tactile card flip tick
   */
  public playFlip(): void {
    const ctx = this.getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(640, now + 0.055);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.11, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + 0.08);
  }

  /**
   * Synthesized firework rocket whistle + warm deep "Bùmmm!" explosion + festive shimmer
   */
  public playFireworkBoom(): void {
    const ctx = this.getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;

    // 1. Short rising firework whistle ("Vút...")
    const whistleOsc = ctx.createOscillator();
    const whistleGain = ctx.createGain();
    whistleOsc.type = 'sine';
    whistleOsc.frequency.setValueAtTime(480, now);
    whistleOsc.frequency.exponentialRampToValueAtTime(1480, now + 0.14);

    whistleGain.gain.setValueAtTime(0.001, now);
    whistleGain.gain.linearRampToValueAtTime(0.08, now + 0.04);
    whistleGain.gain.exponentialRampToValueAtTime(0.001, now + 0.155);

    whistleOsc.connect(whistleGain);
    whistleGain.connect(ctx.destination);
    whistleOsc.start(now);
    whistleOsc.stop(now + 0.16);

    // 2. Deep warm "Bùmmm!" bass thump
    const boomStart = now + 0.13;
    const subOsc = ctx.createOscillator();
    const subGain = ctx.createGain();
    subOsc.type = 'sine';
    subOsc.frequency.setValueAtTime(150, boomStart);
    subOsc.frequency.exponentialRampToValueAtTime(34, boomStart + 0.42);

    subGain.gain.setValueAtTime(0.001, boomStart);
    subGain.gain.linearRampToValueAtTime(0.32, boomStart + 0.02);
    subGain.gain.exponentialRampToValueAtTime(0.001, boomStart + 0.48);

    subOsc.connect(subGain);
    subGain.connect(ctx.destination);
    subOsc.start(boomStart);
    subOsc.stop(boomStart + 0.5);

    // 3. Filtered noise burst for crisp firework crackle / boom texture
    const bufferSize = Math.floor(ctx.sampleRate * 0.45);
    const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      // Exponential envelope with slight crackle modulation
      const env = Math.pow(1 - i / bufferSize, 1.8);
      data[i] = (Math.random() * 2 - 1) * env;
    }

    const noiseSource = ctx.createBufferSource();
    noiseSource.buffer = noiseBuffer;

    const lowpass = ctx.createBiquadFilter();
    lowpass.type = 'lowpass';
    lowpass.frequency.setValueAtTime(1900, boomStart);
    lowpass.frequency.exponentialRampToValueAtTime(220, boomStart + 0.42);

    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(0.001, boomStart);
    noiseGain.gain.linearRampToValueAtTime(0.24, boomStart + 0.018);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, boomStart + 0.44);

    noiseSource.connect(lowpass);
    lowpass.connect(noiseGain);
    noiseGain.connect(ctx.destination);
    noiseSource.start(boomStart);
    noiseSource.stop(boomStart + 0.45);

    // 4. Joyful high sparkle chimes right after the boom
    const sparkles = [783.99, 1046.5, 1318.5]; // G5 - C6 - E6
    sparkles.forEach((freq, i) => {
      const t = boomStart + 0.07 + i * 0.055;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);

      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.09, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.3);
    });
  }

  /**
   * Gentle descending double tone on mismatch
   */
  public playMismatch(): void {
    const ctx = this.getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const notes = [275, 215];

    notes.forEach((freq, idx) => {
      const start = now + idx * 0.11;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.88, start + 0.12);

      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.1, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.17);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(start);
      osc.stop(start + 0.18);
    });
  }

  /**
   * Magical shimmer chime when temporary 3-turn Hint activates
   */
  public playHint(): void {
    const ctx = this.getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const notes = [440, 554.37, 659.25, 880];

    notes.forEach((freq, idx) => {
      const start = now + idx * 0.075;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.11, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.35);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(start);
      osc.stop(start + 0.38);
    });
  }

  /**
   * Grand victory fanfare + fireworks salvo
   */
  public playVictory(colors?: string[]): void {
    this.launchFireworks(colors, 'victory');

    const ctx = this.getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];

    notes.forEach((freq, idx) => {
      const start = now + idx * 0.095;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.15, start + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.58);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(start);
      osc.stop(start + 0.6);
    });
  }

  // =========================================================================
  // HTML5 Canvas Particle Fireworks Overlay
  // =========================================================================
  private ensureCanvas(): CanvasRenderingContext2D | null {
    if (typeof window === 'undefined' || typeof document === 'undefined') return null;

    if (!this.canvas) {
      const canvas = document.createElement('canvas');
      canvas.style.position = 'fixed';
      canvas.style.inset = '0';
      canvas.style.width = '100vw';
      canvas.style.height = '100vh';
      canvas.style.pointerEvents = 'none';
      canvas.style.zIndex = '60';
      document.body.appendChild(canvas);
      this.canvas = canvas;
      this.canvasCtx = canvas.getContext('2d');
    }

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = window.innerWidth;
    const height = window.innerHeight;
    if (this.canvas.width !== Math.floor(width * dpr) || this.canvas.height !== Math.floor(height * dpr)) {
      this.canvas.width = Math.floor(width * dpr);
      this.canvas.height = Math.floor(height * dpr);
      if (this.canvasCtx) {
        this.canvasCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
    }

    return this.canvasCtx;
  }

  private spawnBurst(x: number, y: number, palette: string[], count: number): void {
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.25;
      const speed = 2.6 + Math.random() * 6.8;
      const color = palette[Math.floor(Math.random() * palette.length)];

      this.particles.push({
        x,
        y,
        trailX: x,
        trailY: y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 1.2,
        alpha: 1,
        decay: 0.015 + Math.random() * 0.015,
        size: 2.2 + Math.random() * 2.8,
        color,
        sparkle: Math.random() > 0.45,
      });
    }
  }

  private startAnimationLoop(): void {
    if (this.rafId !== null) return;

    const tick = () => {
      const ctx = this.canvasCtx;
      const canvas = this.canvas;
      if (!ctx || !canvas) {
        this.rafId = null;
        return;
      }

      const width = window.innerWidth;
      const height = window.innerHeight;
      ctx.clearRect(0, 0, width, height);

      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.trailX = p.x;
        p.trailY = p.y;
        p.x += p.vx;
        p.y += p.vy;
        p.vx *= 0.965;
        p.vy = p.vy * 0.965 + 0.14; // gravity
        p.alpha -= p.decay;

        if (p.alpha <= 0.02) {
          this.particles.splice(i, 1);
          continue;
        }

        const flicker = p.sparkle && Math.random() > 0.7 ? 0.45 : 1;
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.alpha * flicker);

        // Glowing streak trail
        ctx.strokeStyle = p.color;
        ctx.lineWidth = p.size * 0.75;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(p.trailX, p.trailY);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();

        // Bright particle core
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * 0.65, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      if (this.particles.length > 0) {
        this.rafId = window.requestAnimationFrame(tick);
      } else {
        ctx.clearRect(0, 0, width, height);
        this.rafId = null;
      }
    };

    this.rafId = window.requestAnimationFrame(tick);
  }

  /**
   * Launch colorful fireworks particles across the viewport.
   */
  public launchFireworks(
    colors: string[] = ['#10b981', '#38bdf8', '#facc15', '#f472b6', '#ffffff'],
    intensity: 'match' | 'victory' = 'match'
  ): void {
    if (typeof window === 'undefined') return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;

    const ctx = this.ensureCanvas();
    if (!ctx) return;

    const w = window.innerWidth;
    const h = window.innerHeight;

    if (intensity === 'match') {
      // 2 bright synchronized bursts across upper/mid screen
      this.spawnBurst(w * (0.28 + Math.random() * 0.18), h * (0.26 + Math.random() * 0.18), colors, 42);
      window.setTimeout(() => {
        this.spawnBurst(w * (0.56 + Math.random() * 0.18), h * (0.24 + Math.random() * 0.2), colors, 42);
        this.startAnimationLoop();
      }, 110);
      this.startAnimationLoop();
    } else {
      // Grand victory fireworks salvo (5 staggered bursts)
      const positions = [
        [0.22, 0.3],
        [0.5, 0.24],
        [0.78, 0.32],
        [0.35, 0.42],
        [0.66, 0.4],
      ];
      positions.forEach(([rx, ry], idx) => {
        window.setTimeout(() => {
          this.spawnBurst(w * rx, h * ry, colors, 54);
          this.startAnimationLoop();
        }, idx * 170);
      });
    }
  }

  /**
   * Combined Match Celebration: "Vút... Bùmmm!" sound + radiant fireworks burst
   */
  public triggerMatchCelebration(colors?: string[]): void {
    this.playFireworkBoom();
    this.launchFireworks(colors, 'match');
  }
}

export const fxEngine = new FireworksAndSoundEngine();
