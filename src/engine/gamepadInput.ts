export interface GamepadHandlers {
  onNavigate: (delta: -1 | 1) => void;
  onPlay: () => void;
  onReturn: () => void;
  onConnectionChange: (connected: boolean) => void;
}

export class GamepadController {
  private handlers: GamepadHandlers;
  private rafId = 0;
  private connectedCount = 0;
  private lastNavAt = 0;
  private prevA = false;
  private prevB = false;
  private prevNavDir = 0;
  private destroyed = false;

  constructor(handlers: GamepadHandlers) {
    this.handlers = handlers;
    window.addEventListener('gamepadconnected', this.handleConnect);
    window.addEventListener('gamepaddisconnected', this.handleDisconnect);
    this.syncExisting();
  }

  private syncExisting(): void {
    if (typeof navigator === 'undefined' || !navigator.getGamepads) return;
    const pads = navigator.getGamepads();
    let count = 0;
    for (let i = 0; i < pads.length; i++) {
      if (pads[i]) count += 1;
    }
    this.connectedCount = count;
    if (count > 0) {
      this.handlers.onConnectionChange(true);
      this.startLoop();
    }
  }

  private handleConnect = (): void => {
    this.connectedCount += 1;
    this.handlers.onConnectionChange(true);
    this.startLoop();
  };

  private handleDisconnect = (): void => {
    this.syncAfterDisconnect();
  };

  private syncAfterDisconnect(): void {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    let count = 0;
    for (let i = 0; i < pads.length; i++) {
      if (pads[i]) count += 1;
    }
    this.connectedCount = count;
    if (count === 0) {
      this.handlers.onConnectionChange(false);
      this.stopLoop();
    }
  }

  private startLoop(): void {
    if (this.rafId || this.destroyed) return;
    this.rafId = requestAnimationFrame(this.poll);
  }

  private stopLoop(): void {
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
  }

  private poll = (now: number): void => {
    this.rafId = 0;
    if (this.destroyed || this.connectedCount === 0) return;

    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    let dir = 0;
    let pressedA = false;
    let pressedB = false;

    for (let i = 0; i < pads.length; i++) {
      const pad = pads[i];
      if (!pad) continue;

      const dpadUp = pad.buttons[12]?.pressed ?? false;
      const dpadDown = pad.buttons[13]?.pressed ?? false;
      const dpadLeft = pad.buttons[14]?.pressed ?? false;
      const dpadRight = pad.buttons[15]?.pressed ?? false;
      const axisX = pad.axes[0] ?? 0;
      const axisY = pad.axes[1] ?? 0;

      // Primary vertical navigation (D-pad Up/Down & Left Stick Y), with L/R fallback
      if (dpadUp || axisY < -0.58) dir = -1;
      else if (dpadDown || axisY > 0.58) dir = 1;
      else if (dpadLeft || axisX < -0.68) dir = -1;
      else if (dpadRight || axisX > 0.68) dir = 1;

      if (pad.buttons[0]?.pressed) pressedA = true;
      if (pad.buttons[1]?.pressed) pressedB = true;
    }

    if (dir !== 0) {
      const repeatDelay = dir !== this.prevNavDir ? 0 : 230;
      if (now - this.lastNavAt >= repeatDelay) {
        this.lastNavAt = now;
        this.handlers.onNavigate(dir as -1 | 1);
      }
    }
    this.prevNavDir = dir;

    if (pressedA && !this.prevA) {
      this.handlers.onPlay();
    }
    this.prevA = pressedA;

    if (pressedB && !this.prevB) {
      this.handlers.onReturn();
    }
    this.prevB = pressedB;

    this.rafId = requestAnimationFrame(this.poll);
  };

  public destroy(): void {
    this.destroyed = true;
    this.stopLoop();
    window.removeEventListener('gamepadconnected', this.handleConnect);
    window.removeEventListener('gamepaddisconnected', this.handleDisconnect);
  }
}
