import type { GameEntry } from '../data/games';

const SANDBOX_TOKENS =
  'allow-scripts allow-same-origin allow-pointer-lock allow-forms allow-popups allow-popups-to-escape-sandbox allow-modals allow-orientation-lock';
const ALLOW_POLICY = 'autoplay; fullscreen; gamepad; pointer-lock';

export interface LiveStageCallbacks {
  onLoadingChange: (loading: boolean, game: GameEntry) => void;
}

export class LiveStageManager {
  private host: HTMLElement;
  private callbacks: LiveStageCallbacks;
  private activeFrame: HTMLIFrameElement | null = null;
  private activeGameId: string | null = null;
  private swapTimer = 0;
  private safetyTimer = 0;
  private loadToken = 0;
  private interactive = false;

  constructor(host: HTMLElement, callbacks: LiveStageCallbacks) {
    this.host = host;
    this.callbacks = callbacks;
  }

  public loadGame(game: GameEntry, immediate = false): void {
    if (this.activeGameId === game.id && this.activeFrame) {
      return;
    }

    window.clearTimeout(this.swapTimer);
    window.clearTimeout(this.safetyTimer);
    this.loadToken += 1;
    const token = this.loadToken;

    this.callbacks.onLoadingChange(true, game);

    const mount = () => {
      if (token !== this.loadToken) return;
      this.teardownCurrent();

      const iframe = document.createElement('iframe');
      iframe.className = 'stage-iframe';
      iframe.title = `${game.title} live game stage`;
      iframe.referrerPolicy = 'strict-origin-when-cross-origin';
      iframe.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
      iframe.setAttribute('sandbox', SANDBOX_TOKENS);
      iframe.setAttribute('allow', ALLOW_POLICY);
      iframe.allowFullscreen = true;
      iframe.tabIndex = this.interactive ? 0 : -1;

      const markReady = () => {
        if (token !== this.loadToken) return;
        window.clearTimeout(this.safetyTimer);
        iframe.classList.add('is-ready');
        this.callbacks.onLoadingChange(false, game);
        if (this.interactive) {
          this.focusFrame();
        }
      };

      iframe.addEventListener('load', markReady, { once: true });
      iframe.addEventListener('error', markReady, { once: true });

      // Reveal stage gracefully even if a third-party subresource delays window.onload
      this.safetyTimer = window.setTimeout(markReady, 5500);

      // Assign src after security and referrer policies are configured
      iframe.src = game.liveUrl;

      this.host.appendChild(iframe);
      this.activeFrame = iframe;
      this.activeGameId = game.id;
    };

    if (immediate) {
      mount();
    } else {
      // Short debounce prevents WebGL context churn when scrubbing quickly through the dock
      this.swapTimer = window.setTimeout(mount, 130);
    }
  }

  public setInteractive(active: boolean): void {
    this.interactive = active;
    this.host.classList.toggle('is-interactive', active);
    if (this.activeFrame) {
      this.activeFrame.tabIndex = active ? 0 : -1;
      if (active) {
        this.focusFrame();
      } else {
        this.activeFrame.blur();
      }
    }
  }

  public focusFrame(): void {
    if (!this.activeFrame) return;
    try {
      this.activeFrame.focus({ preventScroll: true });
    } catch {
      this.activeFrame.focus();
    }
  }

  private teardownCurrent(): void {
    if (!this.activeFrame) return;
    const old = this.activeFrame;
    this.activeFrame = null;
    try {
      old.src = 'about:blank';
    } catch {
      // Ignore cross-origin teardown error
    }
    old.remove();
  }

  public destroy(): void {
    window.clearTimeout(this.swapTimer);
    window.clearTimeout(this.safetyTimer);
    this.teardownCurrent();
  }
}
