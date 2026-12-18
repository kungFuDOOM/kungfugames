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
  private safetyTimer = 0;
  private loadToken = 0;
  private interactive = false;

  constructor(host: HTMLElement, callbacks: LiveStageCallbacks) {
    this.host = host;
    this.callbacks = callbacks;
  }

  public launchGame(game: GameEntry): void {
    window.clearTimeout(this.safetyTimer);
    this.loadToken += 1;
    const token = this.loadToken;

    this.teardownCurrent();
    this.callbacks.onLoadingChange(true, game);

    const iframe = document.createElement('iframe');
    iframe.className = 'stage-iframe';
    iframe.title = `${game.title} live game stage`;
    iframe.referrerPolicy = 'strict-origin-when-cross-origin';
    iframe.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
    iframe.setAttribute('sandbox', SANDBOX_TOKENS);
    iframe.setAttribute('allow', ALLOW_POLICY);
    iframe.allowFullscreen = true;
    iframe.tabIndex = 0;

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

    this.safetyTimer = window.setTimeout(markReady, 5000);
    iframe.src = game.liveUrl;

    this.host.appendChild(iframe);
    this.activeFrame = iframe;
    this.activeGameId = game.id;
  }

  public unload(): void {
    window.clearTimeout(this.safetyTimer);
    this.loadToken += 1;
    this.interactive = false;
    this.host.classList.remove('is-interactive');
    this.teardownCurrent();
    this.activeGameId = null;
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

  public getActiveGameId(): string | null {
    return this.activeGameId;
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
    this.unload();
  }
}
