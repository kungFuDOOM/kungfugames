import type { GameItem } from '../data/games';
import { ICONS } from '../icons';
import { PokeJamDemo } from './pokeJamDemo';

export interface GameCardCallbacks {
  onEnterInteractive: (id: string) => void;
  onExitInteractive: (id: string) => void;
  onRequestLoad: (id: string) => void;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export class GameCard {
  public readonly game: GameItem;
  public readonly element: HTMLElement;

  private readonly iframeLayer: HTMLElement;
  private readonly loaderEl: HTMLElement;
  private readonly statusPill: HTMLElement;
  private readonly statusText: HTMLElement;
  private readonly posterTrigger: HTMLButtonElement;
  private readonly playDemoBtn: HTMLButtonElement;
  private readonly exitDemoBtn: HTMLButtonElement;

  private iframeEl: HTMLIFrameElement | null = null;
  private canvasDemo: PokeJamDemo | null = null;
  private loadTimeoutId: number | null = null;
  private mounted = false;
  private loaded = false;
  private interactive = false;

  constructor(game: GameItem, callbacks: GameCardCallbacks) {
    this.game = game;

    const article = document.createElement('article');
    const isCanvasDemo = game.mode === 'canvas';
    const posterBadgeText = isCanvasDemo ? 'PLAYABLE DEMO' : game.genre;
    const hudBadgeText = isCanvasDemo ? 'PLAYABLE DEMO' : 'INTERACTIVE';

    article.className = isCanvasDemo ? 'game-card game-card--canvas' : 'game-card';
    article.dataset.gameId = game.id;
    article.dataset.pattern = game.posterPattern;
    article.style.setProperty('--accent', game.accent);
    article.style.setProperty('--accent-secondary', game.accentSecondary);

    const tagsHtml = game.tags
      .map((tag) => `<span class="game-tag">${escapeHtml(tag)}</span>`)
      .join('');

    article.innerHTML = `
      <div class="card-poster">
        <div class="poster-glow" aria-hidden="true"></div>
        <div class="poster-pattern" aria-hidden="true"></div>
        <div class="poster-grid-floor" aria-hidden="true"></div>
        <div class="poster-watermark" aria-hidden="true">${escapeHtml(game.cabinetNumber)}</div>
        <div class="poster-center">
          <div class="poster-badge">${escapeHtml(posterBadgeText)}</div>
          <button type="button" class="poster-load-btn" aria-label="Load live demo for ${escapeHtml(game.title)}">
            <span class="poster-load-icon">${ICONS.power}</span>
            <span>Load Live Demo</span>
          </button>
        </div>
      </div>

      <div class="card-iframe-layer"></div>

      <div class="card-loader" aria-live="polite">
        <span class="loader-dot"></span>
        <span class="loader-text">LOADING LIVE DEMO...</span>
      </div>

      <div class="card-interactive-hud" aria-hidden="true">
        <div class="hud-left">
          <span class="hud-live-dot"></span>
          <span class="hud-badge">${escapeHtml(hudBadgeText)}</span>
          <span class="hud-title">${escapeHtml(game.title)}</span>
        </div>
        <div class="hud-actions">
          <a
            href="${escapeHtml(game.url)}"
            target="_blank"
            rel="noopener noreferrer"
            class="hud-btn hud-btn--ghost"
            title="Open ${escapeHtml(game.title)} fullscreen in a new tab"
          >
            ${ICONS.external}
            <span>Play Fullscreen</span>
          </a>
          <button type="button" class="hud-btn hud-btn--exit" aria-label="Exit interactive demo">
            ${ICONS.close}
            <span>Exit Demo</span>
            <kbd class="hud-kbd">ESC</kbd>
          </button>
        </div>
      </div>

      <div class="card-overlay">
        <div class="card-top-bar">
          <div class="card-badges">
            <span class="cabinet-pill">CAB ${escapeHtml(game.cabinetNumber)}</span>
            <span class="genre-pill">${escapeHtml(game.genre)}</span>
          </div>
          <div class="card-top-right">
            <span class="status-pill" data-state="standby">
              <span class="status-dot"></span>
              <span class="status-label">STANDBY</span>
            </span>
            <a
              href="${escapeHtml(game.repo)}"
              target="_blank"
              rel="noopener noreferrer"
              class="repo-link"
              aria-label="View ${escapeHtml(game.title)} source code on GitHub"
              title="Source on GitHub"
            >
              ${ICONS.github}
            </a>
          </div>
        </div>

        <div class="card-bottom">
          <div class="card-meta">
            <h2 class="card-title">${escapeHtml(game.title)}</h2>
            <p class="card-desc">${escapeHtml(game.description)}</p>
            <div class="card-tags">${tagsHtml}</div>
          </div>
          <div class="card-actions">
            <button type="button" class="btn btn-primary btn-play-demo">
              <span class="btn-icon">${ICONS.gamepad}</span>
              <span>Play Demo</span>
            </button>
            <a
              href="${escapeHtml(game.url)}"
              target="_blank"
              rel="noopener noreferrer"
              class="btn btn-secondary"
            >
              <span class="btn-icon">${ICONS.external}</span>
              <span>Play Fullscreen</span>
            </a>
          </div>
        </div>
      </div>
    `;

    this.element = article;
    this.iframeLayer = article.querySelector('.card-iframe-layer') as HTMLElement;
    this.loaderEl = article.querySelector('.card-loader') as HTMLElement;
    this.statusPill = article.querySelector('.status-pill') as HTMLElement;
    this.statusText = article.querySelector('.status-label') as HTMLElement;
    this.posterTrigger = article.querySelector('.poster-load-btn') as HTMLButtonElement;
    this.playDemoBtn = article.querySelector('.btn-play-demo') as HTMLButtonElement;
    this.exitDemoBtn = article.querySelector('.hud-btn--exit') as HTMLButtonElement;

    this.posterTrigger.addEventListener('click', (e) => {
      e.stopPropagation();
      callbacks.onRequestLoad(this.game.id);
    });

    this.playDemoBtn.addEventListener('click', () => {
      callbacks.onEnterInteractive(this.game.id);
    });

    this.exitDemoBtn.addEventListener('click', () => {
      callbacks.onExitInteractive(this.game.id);
    });
  }

  mountIframe(): void {
    if (this.mounted) return;
    this.mounted = true;

    if (this.game.mode === 'canvas') {
      if (!this.canvasDemo) {
        this.canvasDemo = new PokeJamDemo(this.iframeLayer);
      }
      this.canvasDemo.setInteractive(this.interactive);
      this.canvasDemo.start();
      this.loaded = true;
      this.syncVisualState();
      if (this.interactive) {
        this.canvasDemo.focus();
      }
      return;
    }

    this.loaded = false;

    const iframe = document.createElement('iframe');
    iframe.className = 'card-iframe';
    iframe.src = this.game.url;
    iframe.title = `${this.game.title} live browser game demo`;
    iframe.allow = 'autoplay; fullscreen; gamepad; pointer-lock; accelerometer; gyroscope';
    iframe.allowFullscreen = true;
    // Explicitly omit allow-top-navigation so embedded games cannot redirect the parent window
    iframe.setAttribute(
      'sandbox',
      'allow-scripts allow-same-origin allow-pointer-lock allow-forms allow-popups allow-popups-to-escape-sandbox',
    );
    iframe.referrerPolicy = 'no-referrer-when-downgrade';
    iframe.setAttribute('loading', 'eager');

    const finishLoading = (): void => {
      if (!this.mounted || this.loaded) return;
      this.loaded = true;
      if (this.loadTimeoutId !== null) {
        window.clearTimeout(this.loadTimeoutId);
        this.loadTimeoutId = null;
      }
      this.syncVisualState();
      if (this.interactive && this.iframeEl) {
        this.focusIframe();
      }
    };

    iframe.addEventListener('load', finishLoading, { once: true });

    // Safety fallback in case a game finishes rendering before onload fires cleanly
    this.loadTimeoutId = window.setTimeout(finishLoading, 9000);

    this.iframeEl = iframe;
    this.iframeLayer.replaceChildren(iframe);
    this.syncVisualState();
  }

  unmountIframe(): void {
    if (!this.mounted) return;
    this.mounted = false;
    this.loaded = false;

    if (this.game.mode === 'canvas') {
      this.canvasDemo?.pause();
      this.syncVisualState();
      return;
    }

    if (this.loadTimeoutId !== null) {
      window.clearTimeout(this.loadTimeoutId);
      this.loadTimeoutId = null;
    }

    if (this.iframeEl) {
      // Blank src before detaching so browsers release WebGL contexts promptly
      try {
        this.iframeEl.src = 'about:blank';
      } catch {
        // Ignore cross-origin edge cases
      }
      this.iframeEl.remove();
      this.iframeEl = null;
    }

    this.iframeLayer.replaceChildren();
    this.syncVisualState();
  }

  setInteractive(active: boolean): void {
    if (this.interactive === active) return;
    this.interactive = active;

    if (this.game.mode === 'canvas') {
      this.canvasDemo?.setInteractive(active);
    }

    this.syncVisualState();

    if (active) {
      if (this.game.mode === 'canvas') {
        this.canvasDemo?.focus();
      } else {
        this.focusIframe();
      }
    } else {
      this.playDemoBtn.focus({ preventScroll: true });
    }
  }

  setFeatured(featured: boolean): void {
    this.element.classList.toggle('game-card--featured', featured);
  }

  setHidden(hidden: boolean): void {
    this.element.classList.toggle('game-card--hidden', hidden);
    this.element.hidden = hidden;
  }

  private focusIframe(): void {
    if (!this.iframeEl) return;
    this.iframeEl.setAttribute('tabindex', '0');
    requestAnimationFrame(() => {
      try {
        this.iframeEl?.focus({ preventScroll: true });
        this.iframeEl?.contentWindow?.focus();
      } catch {
        // Cross-origin focus may be restricted by browser policy
      }
    });
  }

  private syncVisualState(): void {
    this.element.classList.toggle('is-mounted', this.mounted);
    this.element.classList.toggle('is-loaded', this.loaded);
    this.element.classList.toggle('is-loading', this.mounted && !this.loaded);
    this.element.classList.toggle('is-interactive', this.interactive);

    this.posterTrigger.disabled = this.mounted;
    this.posterTrigger.tabIndex = this.mounted ? -1 : 0;

    const hud = this.element.querySelector('.card-interactive-hud');
    hud?.setAttribute('aria-hidden', String(!this.interactive));

    this.loaderEl.setAttribute('aria-hidden', String(!(this.mounted && !this.loaded)));

    if (this.interactive) {
      this.statusPill.dataset.state = 'interactive';
      this.statusText.textContent =
        this.game.mode === 'canvas' ? 'PLAYABLE DEMO' : 'INTERACTIVE';
    } else if (this.mounted && this.loaded) {
      if (this.game.mode === 'canvas') {
        this.statusPill.dataset.state = 'playable';
        this.statusText.textContent = 'PLAYABLE DEMO';
      } else {
        this.statusPill.dataset.state = 'live';
        this.statusText.textContent = 'LIVE DEMO';
      }
    } else if (this.mounted) {
      this.statusPill.dataset.state = 'loading';
      this.statusText.textContent = 'LOADING';
    } else {
      this.statusPill.dataset.state = 'standby';
      this.statusText.textContent = 'STANDBY';
    }
  }
}
