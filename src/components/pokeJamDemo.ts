interface CourtGeometry {
  w: number;
  h: number;
  cx: number;
  rimX: number;
  rimY: number;
  rimRadius: number;
  backboardY: number;
  backboardW: number;
  backboardH: number;
  baselineY: number;
  keyBottomY: number;
  arcRadiusX: number;
  arcRadiusY: number;
  courtTopHalfW: number;
  courtBottomHalfW: number;
}

interface ShootingSpot {
  index: number;
  label: string;
  points: 2 | 3;
  x: number;
  y: number;
  sweetCenter: number;
  sweetHalf: number;
  goodHalf: number;
}

interface BallState {
  active: boolean;
  startX: number;
  startY: number;
  startZ: number;
  targetX: number;
  targetY: number;
  targetZ: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  t: number;
  duration: number;
  peakZ: number;
  spin: number;
  onFire: boolean;
  points: 2 | 3;
  outcome: 'swish' | 'rim-in' | 'miss';
  phase: 'flight' | 'rim-bounce' | 'drop' | 'rebound';
  phaseT: number;
  scored: boolean;
  trail: Array<{ x: number; y: number; r: number; alpha: number; fire: boolean }>;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
  gravity: number;
}

interface FloatingPopup {
  text: string;
  subtext?: string;
  x: number;
  y: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  scale: number;
}

interface HoopersState {
  shooterX: number;
  shooterY: number;
  shooterJumpZ: number;
  shooterJumpVel: number;
  shooterSpotIndex: number;
  shooterReleaseTimer: number;
  dribblePhase: number;
  teammateX: number;
  teammateY: number;
  teammatePhase: number;
  def1X: number;
  def1Y: number;
  def1JumpZ: number;
  def1JumpVel: number;
  def2X: number;
  def2Y: number;
  def2Phase: number;
}

interface CrowdLight {
  rx: number;
  ry: number;
  size: number;
  color: string;
  phase: number;
  speed: number;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * Playable HTML5 Canvas 2D arcade basketball mini-demo for Poke Jam.
 * Runs a lively attract-mode shootout in ambient mode and hands direct
 * shooting and court-spot control to the player in interactive mode.
 */
export class PokeJamDemo {
  private readonly container: HTMLElement;
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;

  private resizeObserver: ResizeObserver | null = null;
  private intersectionObserver: IntersectionObserver | null = null;

  private rafId: number | null = null;
  private lastTime = 0;
  private elapsed = 0;

  private active = false;
  private inViewport = true;
  private pageHidden = false;
  private interactive = false;
  private destroyed = false;

  private width = 640;
  private height = 420;
  private dpr = 1;
  private geo: CourtGeometry;
  private spots: ShootingSpot[] = [];

  // Score & streak state (separate interactive stats from ambient attract score)
  private score = 0;
  private streak = 0;
  private bestStreak = 0;
  private ambientHome = 24;
  private ambientAway = 21;
  private ambientStreak = 1;

  // Interactive shot meter state
  private charging = false;
  private chargeValue = 0;
  private chargeDir = 1;
  private meterFeedbackTimer = 0;
  private meterFeedbackValue = 0;
  private meterFeedbackLabel = '';
  private meterFeedbackColor = '#22c55e';
  private activePointerId: number | null = null;

  // Ambient AI timer
  private ambientCooldown = 0.65;
  private ambientState: 'moving' | 'charging' | 'waiting' = 'moving';
  private ambientChargeTarget = 0.74;

  // Net & rim physics
  private netSway = 0;
  private netSwayVel = 0;
  private netWhip = 0;
  private rimShake = 0;
  private arenaFlash = 0;
  private arenaFlashColor = '#facc15';

  // Entities
  private hoopers: HoopersState;
  private ball: BallState;
  private particles: Particle[] = [];
  private popups: FloatingPopup[] = [];
  private crowdLights: CrowdLight[] = [];

  private readonly reducedMotion: boolean;

  constructor(container: HTMLElement) {
    this.container = container;
    this.reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const canvas = document.createElement('canvas');
    canvas.className = 'card-canvas';
    canvas.setAttribute('role', 'img');
    canvas.setAttribute(
      'aria-label',
      'Playable Poké Jam 2D arcade basketball mini-demo'
    );
    canvas.tabIndex = -1;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('2D canvas context unavailable');
    }

    this.canvas = canvas;
    this.ctx = ctx;
    this.container.replaceChildren(canvas);

    this.geo = this.computeGeometry(this.width, this.height);
    this.spots = this.computeSpots(this.geo);
    this.initCrowdLights();

    const startSpot = this.spots[2];
    this.hoopers = {
      shooterX: startSpot.x,
      shooterY: startSpot.y,
      shooterJumpZ: 0,
      shooterJumpVel: 0,
      shooterSpotIndex: 2,
      shooterReleaseTimer: 0,
      dribblePhase: 0,
      teammateX: this.spots[0].x,
      teammateY: this.spots[0].y,
      teammatePhase: 0,
      def1X: this.geo.cx + 18,
      def1Y: this.geo.keyBottomY - 12,
      def1JumpZ: 0,
      def1JumpVel: 0,
      def2X: this.geo.cx - 70,
      def2Y: this.geo.baselineY + 34,
      def2Phase: 1.4,
    };

    this.ball = this.createIdleBall();

    this.bindObservers();
    this.bindInputEvents();
    this.resize();
    this.render();
  }

  private createIdleBall(): BallState {
    return {
      active: false,
      startX: 0,
      startY: 0,
      startZ: 0,
      targetX: 0,
      targetY: 0,
      targetZ: 0,
      x: 0,
      y: 0,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      t: 0,
      duration: 0.9,
      peakZ: 120,
      spin: 0,
      onFire: false,
      points: 3,
      outcome: 'swish',
      phase: 'flight',
      phaseT: 0,
      scored: false,
      trail: [],
    };
  }

  private initCrowdLights(): void {
    const colors = ['#facc15', '#f97316', '#38bdf8', '#a855f7', '#ffffff'];
    this.crowdLights = [];
    for (let i = 0; i < 34; i += 1) {
      // Deterministic pseudo-random distribution across the upper stadium stands
      const seed = (i * 9301 + 49297) % 233280;
      const r1 = seed / 233280;
      const seed2 = (seed * 9301 + 49297) % 233280;
      const r2 = seed2 / 233280;
      this.crowdLights.push({
        rx: 0.04 + r1 * 0.92,
        ry: 0.1 + r2 * 0.23,
        size: 1.6 + (i % 3) * 1.1,
        color: colors[i % colors.length],
        phase: i * 0.73,
        speed: 1.4 + (i % 4) * 0.6,
      });
    }
  }

  private bindObservers(): void {
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => {
        this.resize();
      });
      this.resizeObserver.observe(this.container);
    }

    if (typeof IntersectionObserver !== 'undefined') {
      this.intersectionObserver = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            this.inViewport = entry.isIntersecting;
          }
          this.syncLoopState();
        },
        { root: null, threshold: 0 }
      );
      this.intersectionObserver.observe(this.container);
    }

    document.addEventListener('visibilitychange', this.handleVisibilityChange);
  }

  private bindInputEvents(): void {
    this.canvas.addEventListener('pointerdown', this.handlePointerDown);
    window.addEventListener('pointerup', this.handlePointerUp);
    window.addEventListener('pointercancel', this.handlePointerUp);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
  }

  private handleVisibilityChange = (): void => {
    this.pageHidden = document.hidden;
    this.syncLoopState();
  };

  private handleKeyDown = (event: KeyboardEvent): void => {
    if (!this.interactive || this.destroyed) return;

    if (event.code === 'ArrowLeft' || event.code === 'KeyA') {
      event.preventDefault();
      this.shiftSpot(-1);
      return;
    }

    if (event.code === 'ArrowRight' || event.code === 'KeyD') {
      event.preventDefault();
      this.shiftSpot(1);
      return;
    }

    if (event.code === 'Space') {
      event.preventDefault();
      if (!event.repeat) {
        this.beginInteractiveCharge();
      }
    }
  };

  private handleKeyUp = (event: KeyboardEvent): void => {
    if (!this.interactive || this.destroyed) return;
    if (event.code === 'Space' && this.charging) {
      event.preventDefault();
      this.releaseInteractiveShot();
    }
  };

  private handlePointerDown = (event: PointerEvent): void => {
    if (!this.interactive || this.destroyed) return;
    if (event.button !== 0 && event.pointerType === 'mouse') return;

    const rect = this.canvas.getBoundingClientRect();
    const px = event.clientX - rect.left;
    const py = event.clientY - rect.top;

    // Ignore clicks in the very top interactive HUD area
    if (py < 66) return;

    // Check if the player tapped an unselected court spot to move there
    const hitRadius = Math.max(24, Math.min(34, this.width * 0.045));
    for (const spot of this.spots) {
      const dx = px - spot.x;
      const dy = py - spot.y;
      if (dx * dx + dy * dy <= hitRadius * hitRadius) {
        if (spot.index !== this.hoopers.shooterSpotIndex) {
          this.selectSpot(spot.index);
          return;
        }
      }
    }

    // Otherwise press-and-hold charges the shot meter
    this.activePointerId = event.pointerId;
    try {
      this.canvas.setPointerCapture(event.pointerId);
    } catch {
      // Ignore synthetic event capture errors
    }
    this.beginInteractiveCharge();
  };

  private handlePointerUp = (event: PointerEvent): void => {
    if (!this.interactive || this.destroyed) return;
    if (this.activePointerId !== null && event.pointerId !== this.activePointerId) {
      return;
    }
    this.activePointerId = null;
    if (this.charging) {
      this.releaseInteractiveShot();
    }
  };

  private shiftSpot(delta: number): void {
    const next = clamp(this.hoopers.shooterSpotIndex + delta, 0, this.spots.length - 1);
    this.selectSpot(next);
  }

  private selectSpot(index: number): void {
    if (index < 0 || index >= this.spots.length) return;
    this.hoopers.shooterSpotIndex = index;
    if (this.charging) {
      this.charging = false;
      this.chargeValue = 0;
    }
  }

  private beginInteractiveCharge(): void {
    if (this.ball.active && this.ball.phase === 'flight') return;
    if (this.charging) return;
    this.charging = true;
    this.chargeValue = 0.04;
    this.chargeDir = 1;
    this.meterFeedbackTimer = 0;
  }

  private releaseInteractiveShot(): void {
    if (!this.charging) return;
    this.charging = false;

    const spot = this.spots[this.hoopers.shooterSpotIndex];
    const dist = Math.abs(this.chargeValue - spot.sweetCenter);

    let outcome: 'swish' | 'rim-in' | 'miss';
    if (dist <= spot.sweetHalf) {
      outcome = 'swish';
      this.meterFeedbackLabel = 'PERFECT!';
      this.meterFeedbackColor = '#22c55e';
    } else if (dist <= spot.goodHalf) {
      outcome = 'rim-in';
      this.meterFeedbackLabel = 'GOOD';
      this.meterFeedbackColor = '#facc15';
    } else {
      outcome = 'miss';
      this.meterFeedbackLabel = this.chargeValue < spot.sweetCenter ? 'EARLY' : 'LATE';
      this.meterFeedbackColor = '#ef4444';
    }

    this.meterFeedbackValue = this.chargeValue;
    this.meterFeedbackTimer = 0.85;

    this.launchShot(spot, outcome, this.streak >= 3);
  }

  private launchShot(
    spot: ShootingSpot,
    outcome: 'swish' | 'rim-in' | 'miss',
    isOnFire: boolean
  ): void {
    const g = this.geo;
    this.hoopers.shooterJumpZ = 2;
    this.hoopers.shooterJumpVel = 185;
    this.hoopers.shooterReleaseTimer = 0.42;

    // Defender leaps to contest
    this.hoopers.def1JumpZ = 1;
    this.hoopers.def1JumpVel = 145;

    const startX = this.hoopers.shooterX + (this.hoopers.shooterX < g.cx ? 8 : -8);
    const startY = this.hoopers.shooterY - 2;
    const startZ = 44;

    const missSide = this.hoopers.shooterX < g.cx ? 1 : -1;
    const targetX =
      outcome === 'swish'
        ? g.rimX
        : outcome === 'rim-in'
          ? g.rimX + missSide * (g.rimRadius * 0.55)
          : g.rimX + missSide * (g.rimRadius * 1.15);
    const targetY = g.rimY;
    const targetZ = 0;

    const dist = Math.hypot(targetX - startX, targetY - startY);
    const duration = clamp(0.68 + dist / 820, 0.72, 1.02);

    this.ball = {
      active: true,
      startX,
      startY,
      startZ,
      targetX,
      targetY,
      targetZ,
      x: startX,
      y: startY,
      z: startZ,
      vx: 0,
      vy: 0,
      vz: 0,
      t: 0,
      duration,
      peakZ: Math.max(92, g.h * 0.25 + dist * 0.14),
      spin: 0,
      onFire: isOnFire,
      points: spot.points,
      outcome,
      phase: 'flight',
      phaseT: 0,
      scored: false,
      trail: [],
    };
  }

  public start(): void {
    if (this.destroyed) return;
    this.active = true;
    this.resize();
    this.render();
    this.syncLoopState();
  }

  public pause(): void {
    this.active = false;
    this.charging = false;
    this.syncLoopState();
  }

  public setInteractive(interactive: boolean): void {
    if (this.interactive === interactive) return;
    this.interactive = interactive;
    this.charging = false;
    this.chargeValue = 0;
    this.meterFeedbackTimer = 0;
    this.canvas.tabIndex = interactive ? 0 : -1;

    if (interactive) {
      // Snap cleanly to Top of Key to start interactive shootout
      this.hoopers.shooterSpotIndex = 2;
      this.ball.active = false;
      this.ball.trail = [];
      this.spawnPopup('SHOOTOUT!', 'HOLD SPACE OR TAP', this.geo.cx, this.geo.keyBottomY - 12, '#facc15', 1.12);
    } else {
      this.ambientCooldown = 0.5;
      this.ambientState = 'moving';
    }

    this.render();
  }

  public focus(): void {
    if (!this.interactive) return;
    requestAnimationFrame(() => {
      this.canvas.focus({ preventScroll: true });
    });
  }

  public destroy(): void {
    this.destroyed = true;
    this.active = false;
    this.stopLoop();
    this.resizeObserver?.disconnect();
    this.intersectionObserver?.disconnect();
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    this.canvas.removeEventListener('pointerdown', this.handlePointerDown);
    window.removeEventListener('pointerup', this.handlePointerUp);
    window.removeEventListener('pointercancel', this.handlePointerUp);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    this.canvas.remove();
  }

  private syncLoopState(): void {
    const shouldRun = this.active && this.inViewport && !this.pageHidden && !this.destroyed;
    if (shouldRun && this.rafId === null) {
      this.lastTime = performance.now();
      this.rafId = requestAnimationFrame(this.tick);
    } else if (!shouldRun && this.rafId !== null) {
      this.stopLoop();
    }
  }

  private stopLoop(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  private resize(): void {
    const rect = this.container.getBoundingClientRect();
    const nextW = Math.max(240, Math.round(rect.width || this.width));
    const nextH = Math.max(240, Math.round(rect.height || this.height));
    const nextDpr = Math.min(window.devicePixelRatio || 1, 2);

    if (
      nextW === this.width &&
      nextH === this.height &&
      nextDpr === this.dpr &&
      this.canvas.width === Math.round(nextW * nextDpr)
    ) {
      return;
    }

    this.width = nextW;
    this.height = nextH;
    this.dpr = nextDpr;

    this.canvas.width = Math.round(nextW * nextDpr);
    this.canvas.height = Math.round(nextH * nextDpr);
    this.canvas.style.width = `${nextW}px`;
    this.canvas.style.height = `${nextH}px`;

    this.geo = this.computeGeometry(nextW, nextH);
    this.spots = this.computeSpots(this.geo);

    const activeSpot = this.spots[this.hoopers.shooterSpotIndex] ?? this.spots[2];
    this.hoopers.shooterX = activeSpot.x;
    this.hoopers.shooterY = activeSpot.y;

    this.render();
  }

  private computeGeometry(w: number, h: number): CourtGeometry {
    const cx = w * 0.5;
    const backboardW = clamp(w * 0.16, 74, 120);
    const backboardH = clamp(h * 0.105, 42, 60);
    const backboardY = Math.max(106, h * 0.205);
    const rimY = backboardY + backboardH * 0.78;
    const rimRadius = clamp(backboardW * 0.175, 13, 20);
    const baselineY = Math.max(backboardY + backboardH + 26, h * 0.37);
    const keyBottomY = baselineY + (h - baselineY) * 0.29;
    const arcRadiusX = Math.min(w * 0.38, h * 0.72);
    const arcRadiusY = (h - baselineY) * 0.44;
    const courtTopHalfW = Math.min(w * 0.45, h * 0.92);
    const courtBottomHalfW = Math.max(w * 0.58, courtTopHalfW * 1.48);

    return {
      w,
      h,
      cx,
      rimX: cx,
      rimY,
      rimRadius,
      backboardY,
      backboardW,
      backboardH,
      baselineY,
      keyBottomY,
      arcRadiusX,
      arcRadiusY,
      courtTopHalfW,
      courtBottomHalfW,
    };
  }

  private computeSpots(g: CourtGeometry): ShootingSpot[] {
    const arcSpanX = g.arcRadiusX;
    const arcTopY = g.baselineY + g.arcRadiusY;

    return [
      {
        index: 0,
        label: '3PT',
        points: 3,
        x: g.cx - arcSpanX * 0.94,
        y: g.baselineY + g.arcRadiusY * 0.42,
        sweetCenter: 0.76,
        sweetHalf: 0.072,
        goodHalf: 0.155,
      },
      {
        index: 1,
        label: '2PT',
        points: 2,
        x: g.cx - arcSpanX * 0.52,
        y: g.baselineY + g.arcRadiusY * 0.72,
        sweetCenter: 0.72,
        sweetHalf: 0.09,
        goodHalf: 0.185,
      },
      {
        index: 2,
        label: '3PT',
        points: 3,
        x: g.cx,
        y: arcTopY + 14,
        sweetCenter: 0.75,
        sweetHalf: 0.075,
        goodHalf: 0.16,
      },
      {
        index: 3,
        label: '2PT',
        points: 2,
        x: g.cx + arcSpanX * 0.52,
        y: g.baselineY + g.arcRadiusY * 0.72,
        sweetCenter: 0.72,
        sweetHalf: 0.09,
        goodHalf: 0.185,
      },
      {
        index: 4,
        label: '3PT',
        points: 3,
        x: g.cx + arcSpanX * 0.94,
        y: g.baselineY + g.arcRadiusY * 0.42,
        sweetCenter: 0.76,
        sweetHalf: 0.072,
        goodHalf: 0.155,
      },
    ];
  }

  private tick = (now: number): void => {
    this.rafId = null;
    if (!this.active || !this.inViewport || this.pageHidden || this.destroyed) {
      return;
    }

    const rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    const dt = clamp(rawDt, 0.001, 0.05) * (this.reducedMotion ? 0.55 : 1);

    this.update(dt);
    this.render();

    this.rafId = requestAnimationFrame(this.tick);
  };

  private update(dt: number): void {
    this.elapsed += dt;

    // Decay screen flashes and rim/net physics
    this.arenaFlash = Math.max(0, this.arenaFlash - dt * 1.9);
    this.rimShake = Math.max(0, this.rimShake - dt * 3.8);
    this.netWhip = Math.max(0, this.netWhip - dt * 2.4);

    // Spring solver for swishing net
    const springK = 52;
    const damping = 6.2;
    const force = -springK * this.netSway - damping * this.netSwayVel;
    this.netSwayVel += force * dt;
    this.netSway += this.netSwayVel * dt;

    if (this.meterFeedbackTimer > 0) {
      this.meterFeedbackTimer = Math.max(0, this.meterFeedbackTimer - dt);
    }

    // Update shooter position smoothly toward selected spot
    const targetSpot = this.spots[this.hoopers.shooterSpotIndex] ?? this.spots[2];
    const moveLerp = 1 - Math.exp(-9.5 * dt);
    this.hoopers.shooterX = lerp(this.hoopers.shooterX, targetSpot.x, moveLerp);
    this.hoopers.shooterY = lerp(this.hoopers.shooterY, targetSpot.y, moveLerp);

    if (this.hoopers.shooterReleaseTimer > 0) {
      this.hoopers.shooterReleaseTimer = Math.max(0, this.hoopers.shooterReleaseTimer - dt);
    }

    // Shooter jump arc
    if (this.hoopers.shooterJumpZ > 0 || this.hoopers.shooterJumpVel > 0) {
      this.hoopers.shooterJumpZ += this.hoopers.shooterJumpVel * dt;
      this.hoopers.shooterJumpVel -= 620 * dt;
      if (this.hoopers.shooterJumpZ <= 0) {
        this.hoopers.shooterJumpZ = 0;
        this.hoopers.shooterJumpVel = 0;
      }
    }

    // Defender 1 tracks shooter between shooter and hoop
    const defTargetX = lerp(this.hoopers.shooterX, this.geo.rimX, 0.36);
    const defTargetY = lerp(this.hoopers.shooterY, this.geo.baselineY + 18, 0.42);
    const defLerp = 1 - Math.exp(-4.2 * dt);
    this.hoopers.def1X = lerp(this.hoopers.def1X, defTargetX, defLerp);
    this.hoopers.def1Y = lerp(this.hoopers.def1Y, defTargetY, defLerp);

    if (this.hoopers.def1JumpZ > 0 || this.hoopers.def1JumpVel > 0) {
      this.hoopers.def1JumpZ += this.hoopers.def1JumpVel * dt;
      this.hoopers.def1JumpVel -= 560 * dt;
      if (this.hoopers.def1JumpZ <= 0) {
        this.hoopers.def1JumpZ = 0;
        this.hoopers.def1JumpVel = 0;
      }
    }

    // Teammate & Defender 2 lively court spacing
    this.hoopers.teammatePhase += dt * 1.4;
    this.hoopers.def2Phase += dt * 1.8;
    const mateSpotIdx = this.hoopers.shooterSpotIndex <= 2 ? 4 : 0;
    const mateSpot = this.spots[mateSpotIdx];
    const mateBobX = Math.sin(this.hoopers.teammatePhase) * 16;
    const mateBobY = Math.cos(this.hoopers.teammatePhase * 0.8) * 8;
    this.hoopers.teammateX = lerp(this.hoopers.teammateX, mateSpot.x + mateBobX, 1 - Math.exp(-3.4 * dt));
    this.hoopers.teammateY = lerp(this.hoopers.teammateY, mateSpot.y + mateBobY, 1 - Math.exp(-3.4 * dt));

    const def2TargetX = lerp(this.hoopers.teammateX, this.geo.rimX, 0.44);
    const def2TargetY = lerp(this.hoopers.teammateY, this.geo.baselineY + 26, 0.45);
    this.hoopers.def2X = lerp(this.hoopers.def2X, def2TargetX, 1 - Math.exp(-3.1 * dt));
    this.hoopers.def2Y = lerp(this.hoopers.def2Y, def2TargetY, 1 - Math.exp(-3.1 * dt));

    // Dribble cycle when holding ball on floor
    if (!this.ball.active && this.hoopers.shooterJumpZ === 0) {
      this.hoopers.dribblePhase += dt * (this.charging ? 2.5 : 8.2);
    }

    // Interactive shot meter charge
    if (this.interactive && this.charging) {
      const chargeSpeed = 1.05;
      this.chargeValue += this.chargeDir * chargeSpeed * dt;
      if (this.chargeValue >= 1) {
        this.chargeValue = 1;
        this.chargeDir = -1;
      } else if (this.chargeValue <= 0.08) {
        this.chargeValue = 0.08;
        this.chargeDir = 1;
      }
    }

    // Ambient attract-mode loop
    if (!this.interactive) {
      this.updateAmbientAI(dt);
    }

    // Update basketball flight & physics
    this.updateBall(dt);

    // Update particles & floating popups
    this.updateParticles(dt);
    this.updatePopups(dt);
  }

  private updateAmbientAI(dt: number): void {
    if (this.ball.active) return;

    this.ambientCooldown -= dt;
    if (this.ambientState === 'moving') {
      if (this.ambientCooldown <= 0) {
        this.ambientState = 'charging';
        this.chargeValue = 0.06;
        // Mostly hits swishes & good makes with an occasional dramatic rim bounce
        const roll = Math.random();
        const spot = this.spots[this.hoopers.shooterSpotIndex];
        if (roll < 0.62) {
          this.ambientChargeTarget = spot.sweetCenter + (Math.random() - 0.5) * spot.sweetHalf * 1.1;
        } else if (roll < 0.87) {
          this.ambientChargeTarget = spot.sweetCenter + (Math.random() < 0.5 ? -1 : 1) * (spot.sweetHalf + 0.045);
        } else {
          this.ambientChargeTarget = spot.sweetCenter + 0.21;
        }
      }
    } else if (this.ambientState === 'charging') {
      this.chargeValue = Math.min(1, this.chargeValue + dt * 1.35);
      if (this.chargeValue >= this.ambientChargeTarget) {
        const spot = this.spots[this.hoopers.shooterSpotIndex];
        const dist = Math.abs(this.chargeValue - spot.sweetCenter);
        const outcome: 'swish' | 'rim-in' | 'miss' =
          dist <= spot.sweetHalf ? 'swish' : dist <= spot.goodHalf ? 'rim-in' : 'miss';

        this.launchShot(spot, outcome, this.ambientStreak >= 2);
        this.ambientState = 'waiting';
        this.ambientCooldown = 1.05 + Math.random() * 0.5;
      }
    } else if (this.ambientState === 'waiting') {
      if (this.ambientCooldown <= 0) {
        // Pick a fresh spot around the court
        let nextIdx = Math.floor(Math.random() * this.spots.length);
        if (nextIdx === this.hoopers.shooterSpotIndex) {
          nextIdx = (nextIdx + 1) % this.spots.length;
        }
        this.hoopers.shooterSpotIndex = nextIdx;
        this.ambientState = 'moving';
        this.ambientCooldown = 0.72 + Math.random() * 0.45;
      }
    }
  }

  private updateBall(dt: number): void {
    const b = this.ball;
    if (!b.active) return;

    b.spin += dt * 13;

    if (b.phase === 'flight') {
      b.t += dt / b.duration;
      const u = clamp(b.t, 0, 1);

      b.x = lerp(b.startX, b.targetX, u);
      b.y = lerp(b.startY, b.targetY, u);
      // Smooth parabolic height peaking at u ~ 0.48
      const baseZ = lerp(b.startZ, b.targetZ, u);
      const arc = 4 * b.peakZ * u * (1 - u);
      b.z = baseZ + arc;

      const screenX = b.x;
      const screenY = b.y - b.z;
      b.trail.push({
        x: screenX,
        y: screenY,
        r: clamp(9 - u * 1.5, 5.5, 9),
        alpha: 0.9,
        fire: b.onFire,
      });
      if (b.trail.length > (b.onFire ? 18 : 11)) {
        b.trail.shift();
      }

      if (b.onFire) {
        this.spawnFireEmbers(screenX, screenY, 2);
      }

      if (u >= 1) {
        if (b.outcome === 'swish') {
          this.handleScore(true);
          b.phase = 'drop';
          b.phaseT = 0;
          b.vx = (b.targetX - b.startX) * 0.08;
          b.vy = 95;
        } else if (b.outcome === 'rim-in') {
          this.rimShake = 0.7;
          this.spawnSparks(this.geo.rimX, this.geo.rimY, '#facc15', 7);
          b.phase = 'rim-bounce';
          b.phaseT = 0;
          b.vx = (this.geo.rimX - b.x) * 2.5;
          b.vy = -125;
        } else {
          this.handleMiss();
          b.phase = 'rebound';
          b.phaseT = 0;
          const kickDir = b.x >= this.geo.rimX ? 1 : -1;
          b.vx = kickDir * (90 + Math.random() * 60);
          b.vy = -95;
          b.z = 8;
        }
      }
    } else if (b.phase === 'rim-bounce') {
      b.phaseT += dt;
      b.x = lerp(b.x, this.geo.rimX, clamp(dt * 8, 0, 1));
      b.vy += 680 * dt;
      b.y += b.vy * dt;
      b.z = 0;

      if (b.phaseT >= 0.34 && b.y >= this.geo.rimY) {
        b.y = this.geo.rimY;
        this.handleScore(false);
        b.phase = 'drop';
        b.phaseT = 0;
        b.vx = 0;
        b.vy = 110;
      }
    } else if (b.phase === 'drop') {
      b.phaseT += dt;
      b.vy += 520 * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.z = 0;
      if (b.phaseT >= 0.56 || b.y > this.geo.baselineY + 42) {
        b.active = false;
        b.trail = [];
      }
    } else if (b.phase === 'rebound') {
      b.phaseT += dt;
      b.vy += 620 * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.z = 0;

      const floorY = this.geo.baselineY + 34;
      if (b.y > floorY && b.vy > 0) {
        b.y = floorY;
        b.vy = -b.vy * 0.45;
        b.vx *= 0.72;
      }

      if (b.phaseT >= 0.85) {
        b.active = false;
        b.trail = [];
      }
    }

    for (const pt of b.trail) {
      pt.alpha = Math.max(0, pt.alpha - dt * 2.5);
    }
  }

  private handleScore(isSwish: boolean): void {
    const b = this.ball;
    if (b.scored) return;
    b.scored = true;

    const g = this.geo;
    this.netWhip = isSwish ? 1.0 : 0.65;
    this.netSwayVel = (b.startX < g.cx ? 1 : -1) * (isSwish ? 14 : 8);
    this.arenaFlash = isSwish ? 0.55 : 0.32;

    if (this.interactive) {
      this.streak += 1;
      if (this.streak > this.bestStreak) {
        this.bestStreak = this.streak;
      }
      const isOnFire = this.streak >= 3;
      const pts = b.points;
      this.score += pts;

      this.arenaFlashColor = isOnFire ? '#f97316' : isSwish ? '#22c55e' : '#facc15';
      this.spawnSparks(g.rimX, g.rimY + 12, isOnFire ? '#f97316' : '#facc15', isSwish ? 22 : 13);

      const mainText = isSwish ? `SWISH! +${pts}` : `+${pts}`;
      const subText =
        this.streak === 3
          ? 'ON FIRE!'
          : this.streak > 3
            ? `${this.streak}X FIRE STREAK!`
            : isSwish
              ? 'CLEAN'
              : 'BUCKET';
      this.spawnPopup(
        mainText,
        subText,
        g.rimX,
        g.rimY - 14,
        isOnFire ? '#fb923c' : isSwish ? '#4ade80' : '#facc15',
        isOnFire ? 1.2 : 1.05
      );
    } else {
      this.ambientStreak += 1;
      this.ambientHome += b.points;
      if (Math.random() < 0.45) {
        this.ambientAway += Math.random() < 0.65 ? 2 : 3;
      }
      if (this.ambientHome > 99) {
        this.ambientHome = 20;
        this.ambientAway = 18;
      }

      const isOnFire = this.ambientStreak >= 3;
      this.arenaFlashColor = isOnFire ? '#f97316' : '#facc15';
      this.spawnSparks(g.rimX, g.rimY + 12, isOnFire ? '#f97316' : '#facc15', isSwish ? 18 : 11);

      const label = isSwish ? 'SWISH!' : `+${b.points}`;
      const sub = isSwish ? `+${b.points}` : isOnFire ? 'ON FIRE!' : undefined;
      this.spawnPopup(
        label,
        sub,
        g.rimX,
        g.rimY - 12,
        isOnFire ? '#fb923c' : isSwish ? '#4ade80' : '#facc15',
        isOnFire ? 1.15 : 1.0
      );
    }
  }

  private handleMiss(): void {
    const g = this.geo;
    this.rimShake = 1.0;
    this.netSwayVel = (Math.random() < 0.5 ? -1 : 1) * 4.5;
    this.spawnSparks(g.rimX, g.rimY, '#f87171', 10);

    if (this.interactive) {
      this.streak = 0;
      this.spawnPopup('CLANK!', 'TRY AGAIN', g.rimX, g.rimY - 10, '#f87171', 0.96);
    } else {
      this.ambientStreak = 0;
      this.spawnPopup('RIM OUT!', undefined, g.rimX, g.rimY - 10, '#f87171', 0.92);
    }
  }

  private spawnFireEmbers(x: number, y: number, count: number): void {
    const palette = ['#fef08a', '#facc15', '#f97316', '#ef4444'];
    for (let i = 0; i < count; i += 1) {
      this.particles.push({
        x: x + (Math.random() - 0.5) * 8,
        y: y + (Math.random() - 0.5) * 8,
        vx: (Math.random() - 0.5) * 48,
        vy: -25 - Math.random() * 55,
        size: 2.2 + Math.random() * 3.2,
        life: 0.36 + Math.random() * 0.25,
        maxLife: 0.6,
        color: palette[Math.floor(Math.random() * palette.length)],
        gravity: -40,
      });
    }
  }

  private spawnSparks(x: number, y: number, primary: string, count: number): void {
    const palette = [primary, '#ffffff', '#facc15', '#f97316'];
    for (let i = 0; i < count; i += 1) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const speed = 55 + Math.random() * 145;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 35,
        size: 2 + Math.random() * 3.2,
        life: 0.45 + Math.random() * 0.35,
        maxLife: 0.8,
        color: palette[i % palette.length],
        gravity: 260,
      });
    }
  }

  private spawnPopup(
    text: string,
    subtext: string | undefined,
    x: number,
    y: number,
    color: string,
    scale: number
  ): void {
    this.popups.push({
      text,
      subtext,
      x,
      y,
      vy: -42,
      life: 1.15,
      maxLife: 1.15,
      color,
      scale,
    });
  }

  private updateParticles(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i -= 1) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
  }

  private updatePopups(dt: number): void {
    for (let i = this.popups.length - 1; i >= 0; i -= 1) {
      const pop = this.popups[i];
      pop.life -= dt;
      if (pop.life <= 0) {
        this.popups.splice(i, 1);
        continue;
      }
      pop.y += pop.vy * dt;
      pop.vy *= Math.pow(0.28, dt);
    }
  }

  // =========================================================================
  // Rendering
  // =========================================================================

  private render(): void {
    const ctx = this.ctx;
    const g = this.geo;

    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    this.drawArenaBackground(ctx, g);
    this.drawHardwoodCourt(ctx, g);
    this.drawShootingSpots(ctx);
    this.drawHoopBack(ctx, g);

    // Draw entities sorted back-to-front by Y coordinate
    const isOnFire = this.interactive ? this.streak >= 3 : this.ambientStreak >= 3;
    const drawList: Array<{ y: number; draw: () => void }> = [
      {
        y: this.hoopers.def2Y,
        draw: () =>
          this.drawHooper(ctx, this.hoopers.def2X, this.hoopers.def2Y, 0, {
            team: 'away',
            jersey: '09',
            hasBall: false,
            onFire: false,
            armsUp: true,
            facing: this.hoopers.teammateX > this.hoopers.def2X ? 1 : -1,
            bob: Math.sin(this.elapsed * 5 + 1.1) * 1.8,
          }),
      },
      {
        y: this.hoopers.def1Y,
        draw: () =>
          this.drawHooper(ctx, this.hoopers.def1X, this.hoopers.def1Y, this.hoopers.def1JumpZ, {
            team: 'away',
            jersey: '24',
            hasBall: false,
            onFire: false,
            armsUp: this.hoopers.def1JumpZ > 4 || this.charging,
            facing: this.hoopers.shooterX > this.hoopers.def1X ? 1 : -1,
            bob: Math.sin(this.elapsed * 6.2) * 2.1,
          }),
      },
      {
        y: this.hoopers.teammateY,
        draw: () =>
          this.drawHooper(ctx, this.hoopers.teammateX, this.hoopers.teammateY, 0, {
            team: 'home',
            jersey: '06',
            hasBall: false,
            onFire: false,
            armsUp: this.arenaFlash > 0.15,
            facing: g.cx > this.hoopers.teammateX ? 1 : -1,
            bob: Math.sin(this.elapsed * 4.8 + 2.2) * 1.9,
          }),
      },
      {
        y: this.hoopers.shooterY,
        draw: () =>
          this.drawHooper(
            ctx,
            this.hoopers.shooterX,
            this.hoopers.shooterY,
            this.hoopers.shooterJumpZ,
            {
              team: 'home',
              jersey: '25',
              hasBall: !this.ball.active,
              onFire: isOnFire,
              armsUp: this.hoopers.shooterReleaseTimer > 0 || this.charging,
              facing: g.cx >= this.hoopers.shooterX ? 1 : -1,
              bob: Math.sin(this.elapsed * 5.6) * 1.5,
              crouching: this.charging,
              isPlayer: true,
            }
          ),
      },
    ];

    drawList.sort((a, b) => a.y - b.y);
    for (const item of drawList) {
      item.draw();
    }

    // Draw ball (or rim front over ball when descending through net)
    const ballDescendingThroughRim =
      this.ball.active &&
      (this.ball.phase === 'drop' || (this.ball.phase === 'flight' && this.ball.t > 0.88));

    if (ballDescendingThroughRim) {
      this.drawBall(ctx);
      this.drawHoopFront(ctx, g);
    } else {
      this.drawHoopFront(ctx, g);
      this.drawBall(ctx);
    }

    this.drawParticles(ctx);
    this.drawPopups(ctx);

    if (this.interactive) {
      this.drawShotMeter(ctx);
      this.drawInteractiveHudOverlay(ctx, g);
    } else {
      this.drawAmbientScoreTicker(ctx, g);
    }

    ctx.restore();
  }

  private drawArenaBackground(ctx: CanvasRenderingContext2D, g: CourtGeometry): void {
    // Deep stadium bowl gradient
    const bgGrad = ctx.createLinearGradient(0, 0, 0, g.baselineY + 20);
    bgGrad.addColorStop(0, '#070912');
    bgGrad.addColorStop(0.55, '#10152a');
    bgGrad.addColorStop(1, '#1a1b2e');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, g.w, g.baselineY + 24);

    // Subtle stadium tiered stands bands
    ctx.fillStyle = 'rgba(255, 255, 255, 0.025)';
    for (let i = 0; i < 4; i += 1) {
      const bandY = g.baselineY - 22 - i * 22;
      ctx.fillRect(0, bandY, g.w, 8);
    }

    // Bokeh crowd lights
    for (const light of this.crowdLights) {
      const pulse = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(this.elapsed * light.speed + light.phase));
      const boost = this.arenaFlash * 0.5;
      ctx.globalAlpha = clamp(pulse * 0.42 + boost, 0.1, 0.9);
      ctx.fillStyle = light.color;
      ctx.beginPath();
      ctx.arc(light.rx * g.w, light.ry * g.h, light.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Volumetric overhead arena spotlight beams
    const beamConfigs = [
      { x: g.w * 0.18, color: 'rgba(250, 204, 21, 0.085)' },
      { x: g.w * 0.5, color: 'rgba(251, 146, 60, 0.11)' },
      { x: g.w * 0.82, color: 'rgba(56, 189, 248, 0.085)' },
    ];
    for (const beam of beamConfigs) {
      const beamGrad = ctx.createLinearGradient(beam.x, 0, beam.x, g.h * 0.72);
      beamGrad.addColorStop(0, beam.color);
      beamGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = beamGrad;
      ctx.beginPath();
      ctx.moveTo(beam.x - 28, 0);
      ctx.lineTo(beam.x + 28, 0);
      ctx.lineTo(beam.x + g.w * 0.17, g.h * 0.72);
      ctx.lineTo(beam.x - g.w * 0.17, g.h * 0.72);
      ctx.closePath();
      ctx.fill();
    }

    // Score flash glow in arena rafters
    if (this.arenaFlash > 0.01) {
      const flashGrad = ctx.createRadialGradient(g.rimX, g.rimY, 10, g.rimX, g.rimY, g.w * 0.45);
      flashGrad.addColorStop(0, this.arenaFlashColor);
      flashGrad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = this.arenaFlash * 0.34;
      ctx.fillStyle = flashGrad;
      ctx.fillRect(0, 0, g.w, g.h);
      ctx.globalAlpha = 1;
    }

    // Arena baseline LED wall ribbon
    ctx.fillStyle = '#0c1020';
    ctx.fillRect(0, g.baselineY - 12, g.w, 12);
    ctx.fillStyle = 'rgba(250, 204, 21, 0.45)';
    ctx.fillRect(0, g.baselineY - 2, g.w, 2);
  }

  private drawHardwoodCourt(ctx: CanvasRenderingContext2D, g: CourtGeometry): void {
    // Dark arena apron around the hardwood
    ctx.fillStyle = '#0d101c';
    ctx.fillRect(0, g.baselineY, g.w, g.h - g.baselineY);

    // Perspective hardwood trapezoid
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(g.cx - g.courtTopHalfW, g.baselineY);
    ctx.lineTo(g.cx + g.courtTopHalfW, g.baselineY);
    ctx.lineTo(g.cx + g.courtBottomHalfW, g.h);
    ctx.lineTo(g.cx - g.courtBottomHalfW, g.h);
    ctx.closePath();
    ctx.clip();

    // Base maple hardwood gradient
    const floorGrad = ctx.createLinearGradient(0, g.baselineY, 0, g.h);
    floorGrad.addColorStop(0, '#7c4a1d');
    floorGrad.addColorStop(0.45, '#a86428');
    floorGrad.addColorStop(0.85, '#8c4f1f');
    floorGrad.addColorStop(1, '#5c3112');
    ctx.fillStyle = floorGrad;
    ctx.fillRect(0, g.baselineY, g.w, g.h - g.baselineY);

    // Perspective maple planks converging above the hoop
    const numStrips = 18;
    for (let i = 0; i < numStrips; i += 1) {
      const t0 = i / numStrips;
      const t1 = (i + 1) / numStrips;
      const topX0 = lerp(g.cx - g.courtTopHalfW, g.cx + g.courtTopHalfW, t0);
      const topX1 = lerp(g.cx - g.courtTopHalfW, g.cx + g.courtTopHalfW, t1);
      const botX0 = lerp(g.cx - g.courtBottomHalfW, g.cx + g.courtBottomHalfW, t0);
      const botX1 = lerp(g.cx - g.courtBottomHalfW, g.cx + g.courtBottomHalfW, t1);

      ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 224, 170, 0.065)' : 'rgba(42, 18, 4, 0.08)';
      ctx.beginPath();
      ctx.moveTo(topX0, g.baselineY);
      ctx.lineTo(topX1, g.baselineY);
      ctx.lineTo(botX1, g.h);
      ctx.lineTo(botX0, g.h);
      ctx.closePath();
      ctx.fill();
    }

    // Horizontal plank seam lines with perspective spacing
    ctx.strokeStyle = 'rgba(46, 20, 5, 0.18)';
    ctx.lineWidth = 1;
    for (let row = 1; row <= 10; row += 1) {
      const f = Math.pow(row / 10, 1.35);
      const y = lerp(g.baselineY, g.h, f);
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(g.w, y);
      ctx.stroke();
    }

    // Glossy arena light sheen across center hardwood
    const sheenGrad = ctx.createRadialGradient(
      g.cx,
      g.baselineY + (g.h - g.baselineY) * 0.28,
      20,
      g.cx,
      g.baselineY + (g.h - g.baselineY) * 0.35,
      g.courtTopHalfW * 0.9
    );
    sheenGrad.addColorStop(0, 'rgba(254, 240, 138, 0.22)');
    sheenGrad.addColorStop(0.55, 'rgba(249, 115, 22, 0.06)');
    sheenGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = sheenGrad;
    ctx.fillRect(0, g.baselineY, g.w, g.h - g.baselineY);

    // Painted key / lane trapezoid
    const keyTopHalf = Math.min(g.courtTopHalfW * 0.24, 86);
    const keyBotHalf = keyTopHalf * 1.24;
    const keyGrad = ctx.createLinearGradient(0, g.baselineY, 0, g.keyBottomY);
    keyGrad.addColorStop(0, 'rgba(185, 28, 28, 0.68)');
    keyGrad.addColorStop(1, 'rgba(127, 29, 29, 0.54)');
    ctx.fillStyle = keyGrad;
    ctx.beginPath();
    ctx.moveTo(g.cx - keyTopHalf, g.baselineY);
    ctx.lineTo(g.cx + keyTopHalf, g.baselineY);
    ctx.lineTo(g.cx + keyBotHalf, g.keyBottomY);
    ctx.lineTo(g.cx - keyBotHalf, g.keyBottomY);
    ctx.closePath();
    ctx.fill();

    // Key outline & free-throw line
    ctx.strokeStyle = 'rgba(255, 247, 214, 0.78)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Free-throw circle (perspective ellipse)
    ctx.beginPath();
    ctx.ellipse(g.cx, g.keyBottomY, keyBotHalf * 0.68, keyBotHalf * 0.28, 0, 0, Math.PI);
    ctx.stroke();

    ctx.save();
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.ellipse(g.cx, g.keyBottomY, keyBotHalf * 0.68, keyBotHalf * 0.28, 0, Math.PI, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Stylized geometric emblem inside the free-throw circle
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(g.cx, g.keyBottomY, keyBotHalf * 0.24, keyBotHalf * 0.1, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Restricted area arc under hoop
    ctx.strokeStyle = 'rgba(255, 247, 214, 0.65)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(g.cx, g.baselineY + 10, keyTopHalf * 0.44, 16, 0, 0, Math.PI);
    ctx.stroke();

    // Glowing gold/amber 3-point arc
    ctx.save();
    ctx.shadowColor = '#f59e0b';
    ctx.shadowBlur = 16;
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.ellipse(g.cx, g.baselineY + 4, g.arcRadiusX * 0.88, g.arcRadiusY * 0.94, 0, 0.08 * Math.PI, 0.92 * Math.PI);
    ctx.stroke();

    // Crisp bright inner core on the 3-point line
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#fef9c3';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(g.cx, g.baselineY + 4, g.arcRadiusX * 0.88, g.arcRadiusY * 0.94, 0, 0.08 * Math.PI, 0.92 * Math.PI);
    ctx.stroke();
    ctx.restore();

    // Court sideline borders
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.65)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(g.cx - g.courtTopHalfW + 2, g.baselineY);
    ctx.lineTo(g.cx - g.courtBottomHalfW + 2, g.h);
    ctx.moveTo(g.cx + g.courtTopHalfW - 2, g.baselineY);
    ctx.lineTo(g.cx + g.courtBottomHalfW - 2, g.h);
    ctx.stroke();

    ctx.restore();
  }

  private drawShootingSpots(ctx: CanvasRenderingContext2D): void {
    const pulse = 0.65 + 0.35 * Math.sin(this.elapsed * 4.5);

    for (const spot of this.spots) {
      const isSelected = spot.index === this.hoopers.shooterSpotIndex;
      if (!this.interactive && !isSelected) continue;

      const rx = isSelected ? 22 : 17;
      const ry = isSelected ? 9 : 7;

      ctx.save();
      if (isSelected) {
        ctx.shadowColor = '#facc15';
        ctx.shadowBlur = 14;
      }

      // Outer glowing floor ring
      ctx.beginPath();
      ctx.ellipse(spot.x, spot.y + 4, rx, ry, 0, 0, Math.PI * 2);
      ctx.fillStyle = isSelected
        ? `rgba(250, 204, 21, ${0.22 + pulse * 0.14})`
        : 'rgba(255, 255, 255, 0.09)';
      ctx.fill();
      ctx.lineWidth = isSelected ? 2.2 : 1.3;
      ctx.strokeStyle = isSelected
        ? `rgba(254, 240, 138, ${0.75 + pulse * 0.25})`
        : 'rgba(250, 204, 21, 0.45)';
      ctx.stroke();

      // Spot label in interactive mode
      if (this.interactive) {
        ctx.shadowBlur = 0;
        ctx.font = '700 10px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.fillStyle = isSelected ? '#fef08a' : 'rgba(255, 255, 255, 0.72)';
        ctx.fillText(spot.label, spot.x, spot.y + ry + 6);
      }

      ctx.restore();
    }
  }

  private drawHoopBack(ctx: CanvasRenderingContext2D, g: CourtGeometry): void {
    const shakeX = this.rimShake > 0 ? Math.sin(this.elapsed * 58) * this.rimShake * 3.5 : 0;
    const bx = g.rimX + shakeX * 0.35;

    // Stanchion support post behind backboard
    ctx.fillStyle = '#1e2438';
    ctx.fillRect(g.rimX - 7, g.backboardY + g.backboardH * 0.4, 14, g.baselineY - (g.backboardY + g.backboardH * 0.4));
    ctx.fillStyle = '#334155';
    ctx.fillRect(g.rimX - 3, g.backboardY + g.backboardH * 0.4, 3, g.baselineY - (g.backboardY + g.backboardH * 0.4));

    // Glass backboard
    const left = bx - g.backboardW / 2;
    const top = g.backboardY;

    ctx.save();
    ctx.fillStyle = 'rgba(226, 232, 240, 0.14)';
    ctx.fillRect(left, top, g.backboardW, g.backboardH);

    // Diagonal glass reflection
    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.beginPath();
    ctx.moveTo(left + 10, top);
    ctx.lineTo(left + 32, top);
    ctx.lineTo(left + 14, top + g.backboardH);
    ctx.lineTo(left + 2, top + g.backboardH);
    ctx.closePath();
    ctx.fill();

    // Glowing gold/white backboard frame
    ctx.shadowColor = '#facc15';
    ctx.shadowBlur = 10;
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 2.6;
    ctx.strokeRect(left, top, g.backboardW, g.backboardH);

    // Inner shooter's square
    ctx.shadowBlur = 0;
    const sqW = g.backboardW * 0.36;
    const sqH = g.backboardH * 0.44;
    ctx.strokeStyle = '#f97316';
    ctx.lineWidth = 2;
    ctx.strokeRect(bx - sqW / 2, top + g.backboardH - sqH - 6, sqW, sqH);
    ctx.restore();

    // Back half of the orange steel rim
    const rx = g.rimX + shakeX;
    const ry = g.rimY;
    ctx.strokeStyle = '#c2410c';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.ellipse(rx, ry, g.rimRadius, g.rimRadius * 0.3, 0, Math.PI, Math.PI * 2);
    ctx.stroke();
  }

  private drawHoopFront(ctx: CanvasRenderingContext2D, g: CourtGeometry): void {
    const shakeX = this.rimShake > 0 ? Math.sin(this.elapsed * 58) * this.rimShake * 3.5 : 0;
    const rx = g.rimX + shakeX;
    const ry = g.rimY;
    const r = g.rimRadius;

    // Animated procedural swishing net
    const netDepth = r * 1.48 * (1 - this.netWhip * 0.24);
    const bottomHalf = r * (0.56 + this.netWhip * 0.22);
    const sway = this.netSway * 5.5;
    const strands = 7;

    ctx.save();
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.84)';
    ctx.lineWidth = 1.35;

    // Cross-hatched diamond mesh
    for (let i = 0; i < strands; i += 1) {
      const f = i / (strands - 1);
      const topX = rx - r + f * (r * 2);
      const topY = ry + Math.sin(f * Math.PI) * (r * 0.26);
      const botX = rx + sway - bottomHalf + f * (bottomHalf * 2);
      const botY = ry + netDepth - Math.sin(f * Math.PI) * (this.netWhip * 7);

      const midX = lerp(topX, botX, 0.55) + sway * 0.35;
      const midY = lerp(topY, botY, 0.52);

      // Diagonal mesh lines
      if (i < strands - 1) {
        const nextF = (i + 1) / (strands - 1);
        const nextTopX = rx - r + nextF * (r * 2);
        const nextBotX = rx + sway - bottomHalf + nextF * (bottomHalf * 2);

        ctx.beginPath();
        ctx.moveTo(topX, topY);
        ctx.quadraticCurveTo(midX, midY, nextBotX, botY);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(nextTopX, topY);
        ctx.quadraticCurveTo(midX, midY, botX, botY);
        ctx.stroke();
      }
    }

    // Front half of the rim drawn over the ball and net
    ctx.shadowColor = '#f97316';
    ctx.shadowBlur = 8;
    ctx.strokeStyle = '#fb923c';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(rx, ry, r, r * 0.3, 0, 0, Math.PI);
    ctx.stroke();
    ctx.restore();
  }

  private drawHooper(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    jumpZ: number,
    opts: {
      team: 'home' | 'away';
      jersey: string;
      hasBall: boolean;
      onFire: boolean;
      armsUp: boolean;
      facing: number;
      bob: number;
      crouching?: boolean;
      isPlayer?: boolean;
    }
  ): void {
    const scale = clamp(0.76 + ((y - this.geo.baselineY) / (this.geo.h - this.geo.baselineY)) * 0.42, 0.72, 1.15);
    const crouchOffset = opts.crouching ? 5 : 0;
    const drawY = y - jumpZ + opts.bob + crouchOffset;

    ctx.save();

    // Ground shadow
    const shadowScale = clamp(1 - jumpZ / 130, 0.45, 1);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
    ctx.beginPath();
    ctx.ellipse(x, y + 4, 15 * scale * shadowScale, 6 * scale * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();

    // On-fire aura ring under shooter's feet
    if (opts.onFire) {
      const firePulse = 0.7 + 0.3 * Math.sin(this.elapsed * 14);
      const auraGrad = ctx.createRadialGradient(x, y + 3, 2, x, y + 3, 26 * scale);
      auraGrad.addColorStop(0, `rgba(254, 240, 138, ${0.55 * firePulse})`);
      auraGrad.addColorStop(0.55, `rgba(249, 115, 22, ${0.42 * firePulse})`);
      auraGrad.addColorStop(1, 'rgba(239, 68, 68, 0)');
      ctx.fillStyle = auraGrad;
      ctx.beginPath();
      ctx.ellipse(x, y + 3, 26 * scale, 11 * scale, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Team colors: Red/Gold vs Cyan/Violet
    const jerseyPrimary = opts.team === 'home' ? '#dc2626' : '#0284c7';
    const jerseyTrim = opts.team === 'home' ? '#facc15' : '#a78bfa';
    const shortsColor = opts.team === 'home' ? '#991b1b' : '#4c1d95';
    const sneakerColor = opts.team === 'home' ? '#facc15' : '#38bdf8';
    const skinTone = opts.team === 'home' ? '#fde047' : '#e0f2fe';

    ctx.translate(x, drawY);
    ctx.scale(scale, scale);

    // Legs & sneakers
    const legSpread = jumpZ > 5 ? 6 : 4.5;
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 4.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-4, -14);
    ctx.lineTo(-legSpread, -2);
    ctx.moveTo(4, -14);
    ctx.lineTo(legSpread, -2);
    ctx.stroke();

    ctx.fillStyle = sneakerColor;
    ctx.fillRect(-legSpread - 4, -3, 7, 3.5);
    ctx.fillRect(legSpread - 3, -3, 7, 3.5);

    // Shorts
    ctx.fillStyle = shortsColor;
    ctx.beginPath();
    ctx.roundRect(-9, -20, 18, 9, 3);
    ctx.fill();

    // Jersey torso
    ctx.fillStyle = jerseyPrimary;
    ctx.beginPath();
    ctx.roundRect(-10, -37, 20, 19, 5);
    ctx.fill();

    // Jersey gold/violet trim stripe
    ctx.strokeStyle = jerseyTrim;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-9, -20);
    ctx.lineTo(9, -20);
    ctx.stroke();

    // Jersey number
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 9px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(opts.jersey, 0, -28);

    // Arms (shooting / contesting / dribbling)
    ctx.strokeStyle = jerseyPrimary;
    ctx.lineWidth = 4;
    if (opts.armsUp) {
      ctx.beginPath();
      ctx.moveTo(-9, -34);
      ctx.lineTo(-12, -49);
      ctx.moveTo(9, -34);
      ctx.lineTo(12, -49);
      ctx.stroke();
    } else {
      const dribbleY = opts.hasBall ? Math.abs(Math.sin(this.hoopers.dribblePhase)) * 7 : 0;
      ctx.beginPath();
      ctx.moveTo(-9, -33);
      ctx.lineTo(-14, -22);
      ctx.moveTo(9, -33);
      ctx.lineTo(14, -22 + dribbleY * 0.45);
      ctx.stroke();
    }

    // Head with stylized arcade creature-crest / headband
    ctx.fillStyle = skinTone;
    ctx.beginPath();
    ctx.arc(0, -44, 8.5, 0, Math.PI * 2);
    ctx.fill();

    // Stylized ears/crest silhouette (gives playful Poke Jam character!)
    ctx.fillStyle = jerseyTrim;
    ctx.beginPath();
    ctx.moveTo(-6, -50);
    ctx.lineTo(-11, -59);
    ctx.lineTo(-2, -52);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(6, -50);
    ctx.lineTo(11, -59);
    ctx.lineTo(2, -52);
    ctx.closePath();
    ctx.fill();

    // Arcade headband
    ctx.fillStyle = jerseyPrimary;
    ctx.fillRect(-8.5, -48, 17, 3.2);

    // Player indicator chevron in interactive mode
    if (opts.isPlayer && this.interactive) {
      ctx.fillStyle = opts.onFire ? '#fb923c' : '#facc15';
      ctx.beginPath();
      ctx.moveTo(0, -64);
      ctx.lineTo(-5, -71);
      ctx.lineTo(5, -71);
      ctx.closePath();
      ctx.fill();
    }

    // Dribbling basketball in hand when ball is not in flight
    if (opts.hasBall) {
      const bx = opts.armsUp ? 0 : 15 * opts.facing;
      const by = opts.armsUp ? -53 : -10 - Math.abs(Math.sin(this.hoopers.dribblePhase)) * 16;
      this.drawBasketballSprite(ctx, bx, by, 7.2, this.elapsed * 6, opts.onFire);
    }

    ctx.restore();
  }

  private drawBall(ctx: CanvasRenderingContext2D): void {
    const b = this.ball;
    if (!b.active) return;

    const screenX = b.x;
    const screenY = b.y - b.z;

    // Ground shadow
    if (b.phase === 'flight') {
      const shadowScale = clamp(1 - b.z / 210, 0.35, 1);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.32)';
      ctx.beginPath();
      ctx.ellipse(b.x, b.y + 3, 10 * shadowScale, 4.5 * shadowScale, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Glowing arc / fire trail
    for (let i = 0; i < b.trail.length; i += 1) {
      const pt = b.trail[i];
      const frac = (i + 1) / b.trail.length;
      ctx.save();
      ctx.globalAlpha = pt.alpha * frac * (pt.fire ? 0.72 : 0.38);
      if (pt.fire) {
        const grad = ctx.createRadialGradient(pt.x, pt.y, 1, pt.x, pt.y, pt.r * 1.9);
        grad.addColorStop(0, '#fef08a');
        grad.addColorStop(0.45, '#f97316');
        grad.addColorStop(1, 'rgba(239, 68, 68, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.r * 1.9 * frac, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = '#fb923c';
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.r * 0.85 * frac, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    const perspectiveR = clamp(9.5 - (b.phase === 'flight' ? b.t * 1.6 : 1.6), 7.2, 10);
    this.drawBasketballSprite(ctx, screenX, screenY, perspectiveR, b.spin, b.onFire);
  }

  private drawBasketballSprite(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    r: number,
    spin: number,
    onFire: boolean
  ): void {
    ctx.save();
    ctx.translate(x, y);

    if (onFire) {
      ctx.shadowColor = '#f97316';
      ctx.shadowBlur = 16;
    }

    const grad = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.15, 0, 0, r);
    grad.addColorStop(0, onFire ? '#fef08a' : '#fdba74');
    grad.addColorStop(0.55, '#f97316');
    grad.addColorStop(1, '#9a3412');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    // Seam lines
    ctx.rotate(spin);
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(28, 12, 5, 0.72)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-r, 0);
    ctx.lineTo(r, 0);
    ctx.moveTo(0, -r);
    ctx.lineTo(0, r);
    ctx.stroke();

    ctx.restore();
  }

  private drawParticles(ctx: CanvasRenderingContext2D): void {
    for (const p of this.particles) {
      const alpha = clamp(p.life / p.maxLife, 0, 1);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (0.4 + 0.6 * alpha), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  private drawPopups(ctx: CanvasRenderingContext2D): void {
    for (const pop of this.popups) {
      const progress = 1 - pop.life / pop.maxLife;
      const popScale = progress < 0.14 ? lerp(0.55, 1.18, progress / 0.14) : lerp(1.18, 1.0, (progress - 0.14) / 0.86);
      const alpha = progress > 0.72 ? clamp((1 - progress) / 0.28, 0, 1) : 1;

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(pop.x, pop.y);
      ctx.scale(pop.scale * popScale, pop.scale * popScale);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      ctx.font = '800 20px "Syne", "Space Grotesk", sans-serif';
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(9, 10, 15, 0.9)';
      ctx.strokeText(pop.text, 0, 0);
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, 0, 0);

      if (pop.subtext) {
        ctx.font = '700 10px "JetBrains Mono", monospace';
        ctx.lineWidth = 3;
        ctx.strokeText(pop.subtext, 0, 17);
        ctx.fillStyle = '#f8fafc';
        ctx.fillText(pop.subtext, 0, 17);
      }

      ctx.restore();
    }
  }

  private drawShotMeter(ctx: CanvasRenderingContext2D): void {
    if (!this.charging && this.meterFeedbackTimer <= 0) return;

    const spot = this.spots[this.hoopers.shooterSpotIndex];
    const meterH = 82;
    const meterW = 12;
    const side = this.hoopers.shooterX > this.geo.cx ? -1 : 1;
    const mx = clamp(this.hoopers.shooterX + side * 34, 24, this.geo.w - 36);
    const my = clamp(this.hoopers.shooterY - 92, 86, this.geo.h - meterH - 54);

    const val = this.charging ? this.chargeValue : this.meterFeedbackValue;
    const sweetTop = 1 - (spot.sweetCenter + spot.sweetHalf);
    const sweetBot = 1 - (spot.sweetCenter - spot.sweetHalf);
    const goodTop = clamp(1 - (spot.sweetCenter + spot.goodHalf), 0, 1);
    const goodBot = clamp(1 - (spot.sweetCenter - spot.goodHalf), 0, 1);

    ctx.save();

    // Meter housing
    ctx.fillStyle = 'rgba(9, 10, 15, 0.88)';
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(mx - 3, my - 3, meterW + 6, meterH + 6, 8);
    ctx.fill();
    ctx.stroke();

    // Red outer zone
    ctx.fillStyle = 'rgba(239, 68, 68, 0.55)';
    ctx.beginPath();
    ctx.roundRect(mx, my, meterW, meterH, 5);
    ctx.fill();

    // Amber good zone
    ctx.fillStyle = 'rgba(250, 204, 21, 0.72)';
    ctx.fillRect(mx, my + goodTop * meterH, meterW, (goodBot - goodTop) * meterH);

    // Emerald green sweet spot
    ctx.shadowColor = '#22c55e';
    ctx.shadowBlur = 10;
    ctx.fillStyle = '#22c55e';
    ctx.fillRect(mx, my + sweetTop * meterH, meterW, (sweetBot - sweetTop) * meterH);
    ctx.shadowBlur = 0;

    // Fill needle indicator
    const needleY = my + (1 - val) * meterH;
    const inGreen = Math.abs(val - spot.sweetCenter) <= spot.sweetHalf;
    ctx.fillStyle = inGreen ? '#bbf7d0' : '#ffffff';
    ctx.fillRect(mx - 4, needleY - 2.5, meterW + 8, 5);

    if (!this.charging && this.meterFeedbackLabel) {
      ctx.font = '700 10px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = this.meterFeedbackColor;
      ctx.fillText(this.meterFeedbackLabel, mx + meterW / 2, my - 10);
    }

    ctx.restore();
  }

  private drawAmbientScoreTicker(ctx: CanvasRenderingContext2D, g: CourtGeometry): void {
    // Keep narrow mobile cards uncluttered under the top badge row
    if (g.w < 460) return;

    // Subtle retro arena LED scoreboard cleanly above the backboard
    const pillW = 166;
    const pillH = 26;
    const x = g.cx - pillW / 2;
    const y = Math.min(66, g.backboardY - pillH - 12);

    ctx.save();
    ctx.fillStyle = 'rgba(9, 10, 15, 0.74)';
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(x, y, pillW, pillH, 999);
    ctx.fill();
    ctx.stroke();

    ctx.font = '700 11px "JetBrains Mono", monospace';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';

    ctx.fillStyle = '#facc15';
    ctx.fillText(`RED ${String(this.ambientHome).padStart(2, '0')}`, g.cx - 42, y + pillH / 2 + 0.5);

    ctx.fillStyle = 'rgba(255,255,255,0.4)';
    ctx.fillText('VS', g.cx, y + pillH / 2 + 0.5);

    ctx.fillStyle = '#38bdf8';
    ctx.fillText(`BLU ${String(this.ambientAway).padStart(2, '0')}`, g.cx + 42, y + pillH / 2 + 0.5);
    ctx.restore();
  }

  private drawInteractiveHudOverlay(ctx: CanvasRenderingContext2D, g: CourtGeometry): void {
    const isOnFire = this.streak >= 3;
    const compact = g.w < 460;

    // Scoreboard strip cleanly between the card's interactive HUD bar and the backboard
    const boardW = compact ? Math.min(g.w - 24, 300) : 340;
    const boardH = 30;
    const bx = g.cx - boardW / 2;
    const by = Math.max(64, Math.min(68, g.backboardY - boardH - 10));

    ctx.save();
    ctx.fillStyle = 'rgba(9, 10, 15, 0.84)';
    ctx.strokeStyle = isOnFire ? 'rgba(249, 115, 22, 0.85)' : 'rgba(250, 204, 21, 0.45)';
    ctx.lineWidth = isOnFire ? 1.8 : 1.2;
    ctx.beginPath();
    ctx.roundRect(bx, by, boardW, boardH, 10);
    ctx.fill();
    ctx.stroke();

    ctx.font = compact
      ? '700 11px "JetBrains Mono", monospace'
      : '700 12px "JetBrains Mono", monospace';
    ctx.textBaseline = 'middle';
    const cy = by + boardH / 2 + 0.5;

    ctx.textAlign = 'left';
    ctx.fillStyle = '#a5aec6';
    ctx.fillText('PTS', bx + 14, cy);
    ctx.fillStyle = '#facc15';
    ctx.fillText(String(this.score).padStart(2, '0'), bx + 44, cy);

    ctx.textAlign = 'center';
    if (isOnFire) {
      ctx.fillStyle = '#fb923c';
      ctx.fillText(`ON FIRE ${this.streak}X`, g.cx, cy);
    } else {
      ctx.fillStyle = '#f8fafc';
      ctx.fillText(`STREAK ${this.streak}`, g.cx, cy);
    }

    ctx.textAlign = 'right';
    ctx.fillStyle = '#a5aec6';
    ctx.fillText(`BEST ${this.bestStreak}`, bx + boardW - 14, cy);

    // Bottom arcade control prompt pill
    const hintText = compact
      ? 'HOLD SCREEN TO SHOOT  |  TAP SPOTS'
      : 'HOLD SPACE OR CLICK TO SHOOT  |  A / D OR CLICK SPOTS TO MOVE';
    ctx.font = compact
      ? '600 10px "JetBrains Mono", monospace'
      : '600 11px "JetBrains Mono", monospace';
    const textW = ctx.measureText(hintText).width;
    const hintW = Math.min(g.w - 20, textW + 28);
    const hintH = 28;
    const hx = g.cx - hintW / 2;
    const hy = g.h - hintH - 14;

    ctx.fillStyle = 'rgba(9, 10, 15, 0.82)';
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(hx, hy, hintW, hintH, 999);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText(hintText, g.cx, hy + hintH / 2 + 0.5);

    ctx.restore();
  }
}
