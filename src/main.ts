import './styles.css';
import { GAMES, GITHUB_ORG_URL, type GameEntry } from './data/games';
import {
  iconBrandMark,
  iconChevronDown,
  iconChevronUp,
  iconClose,
  iconDoubleChevronDown,
  iconExternal,
  iconGamepad,
  iconGitHub,
  iconMenu,
  iconPlay,
  iconReload,
  iconSoundOff,
  iconSoundOn,
} from './icons';
import { createAmbientShader, type AmbientShaderController } from './engine/ambientShader';
import { ConsoleAudio } from './engine/consoleAudio';
import { LiveStageManager } from './engine/liveStage';
import { GamepadController } from './engine/gamepadInput';

function getInitialIndex(): number {
  const hash = window.location.hash.replace(/^#/, '').trim();
  if (!hash) return 0;
  const idx = GAMES.findIndex((g) => g.id === hash);
  return idx >= 0 ? idx : 0;
}

function renderAnimatedTitle(title: string): DocumentFragment {
  const frag = document.createDocumentFragment();
  const words = title.split(' ');
  let charIndex = 0;

  words.forEach((word, wordIdx) => {
    const wordSpan = document.createElement('span');
    wordSpan.className = 'title-word';

    for (const ch of Array.from(word)) {
      const charSpan = document.createElement('span');
      charSpan.className = 'title-char';
      charSpan.textContent = ch;
      // Cap stagger index so long titles stay super snappy (<= 380ms total)
      charSpan.style.setProperty('--char-i', String(Math.min(charIndex, 14)));
      wordSpan.appendChild(charSpan);
      charIndex += 1;
    }

    frag.appendChild(wordSpan);
    if (wordIdx < words.length - 1) {
      frag.appendChild(document.createTextNode(' '));
      charIndex += 1;
    }
  });

  return frag;
}

// Static CSS fallback layer for any surface that shows a cover. It is painted
// in the element's own backing (under the <img>), so even if WebKit drops or
// re-uploads the <img> texture mid-animation, the art is still on screen.
function coverBackgroundCss(game: GameEntry): string {
  return `background-image:url('${game.cover}');background-position:${game.artFocus ?? '50% 50%'}`;
}

function setCoverBackground(el: HTMLElement, game: GameEntry): void {
  el.style.backgroundImage = `url('${game.cover}')`;
  el.style.backgroundPosition = game.artFocus ?? '50% 50%';
}

// iOS / iPadOS WebKit (incl. iPad reporting as MacIntel with a trackpad)
function isAppleTouchWebKit(): boolean {
  const ua = navigator.userAgent;
  return /iP(hone|ad|od)/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
}

function wrapIndex(idx: number): number {
  return ((idx % GAMES.length) + GAMES.length) % GAMES.length;
}

interface EjectFromState {
  y: number;
  z: number;
  rx: number;
  scale: number;
}

function mountApp(): void {
  const root = document.getElementById('app');
  if (!root) return;

  const totalCount = String(GAMES.length).padStart(2, '0');
  let activeIndex = getInitialIndex();
  let isPlaying = false;
  let isVaultOpen = false;
  let hasNavigated = false;
  let vuPulseEnergy = 0.28;
  let lockFlashTimer = 0;
  let odometerTimer = 0;

  const audio = new ConsoleAudio((strength) => {
    vuPulseEnergy = Math.min(1.0, Math.max(vuPulseEnergy, strength));
  });

  const eqBarsHtml = Array.from(
    { length: 8 },
    (_, i) => `<span class="eq-bar" style="--bar-i:${i}"></span>`
  ).join('');

  root.innerHTML = `
    <div class="console-shell" id="console-shell">
      <div class="stage-layer" id="stage-layer">
        <div class="ambient-fallback" id="ambient-fallback" aria-hidden="true"></div>
        <canvas class="ambient-canvas" id="ambient-canvas" aria-hidden="true"></canvas>
        <div class="stage-grain" aria-hidden="true"></div>
        <div class="stage-frames" id="stage-frames"></div>

        <div class="stage-loader" id="stage-loader" aria-hidden="true">
          <div class="loader-shimmer"></div>
          <div class="loader-center">
            <div class="loader-ring"></div>
            <div class="loader-meta">
              <span class="loader-kicker">MOUNTING CARTRIDGE</span>
              <span class="loader-title" id="loader-title"></span>
            </div>
          </div>
        </div>
      </div>

      <div class="hud-layer" id="hud-layer">
        <header class="hud-topbar">
          <div class="brand-cluster">
            <a
              class="brand-lockup"
              href="#${GAMES[0].id}"
              id="brand-home"
              aria-label="KungFuGames home"
            >
              <span class="brand-mark">${iconBrandMark()}</span>
              <span class="brand-name">KUNGFUGAMES</span>
            </a>
            <span class="brand-divider" aria-hidden="true"></span>
            <a
              class="creator-link"
              href="${GITHUB_ORG_URL}"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="KungFuDOOM on GitHub"
            >
              <span class="creator-by">by <strong>KungFuDOOM</strong></span>
              <span class="creator-gh">${iconGitHub()}</span>
            </a>
          </div>

          <div class="topbar-telemetry" aria-hidden="true">
            <span class="telemetry-chip">KFG-OS // STACK</span>
            <span class="telemetry-sep">/</span>
            <span class="telemetry-code" id="topbar-cart-code">${GAMES[activeIndex].cartCode}</span>
            <span class="topbar-eq" id="topbar-eq">${eqBarsHtml}</span>
          </div>

          <div class="topbar-actions">
            <button
              type="button"
              class="vault-trigger"
              id="vault-trigger"
              aria-expanded="false"
              aria-controls="vault-overlay"
              aria-label="Open all ${GAMES.length} games vault"
            >
              <span class="vault-dot" aria-hidden="true"></span>
              <span class="vault-icon">${iconMenu()}</span>
              <span class="vault-count">${GAMES.length}</span>
              <span class="vault-label">VAULT</span>
            </button>

            <div class="gamepad-badge" id="gamepad-badge" hidden aria-live="polite">
              ${iconGamepad()}
              <span>PAD</span>
            </div>

            <button
              type="button"
              class="sound-toggle"
              id="sound-toggle"
              aria-pressed="${audio.isEnabled() ? 'true' : 'false'}"
              aria-label="Toggle console sound effects"
            >
              <span class="sound-icon" id="sound-icon">${
                audio.isEnabled() ? iconSoundOn() : iconSoundOff()
              }</span>
              <span class="sound-label" id="sound-label">${
                audio.isEnabled() ? 'SFX ON' : 'SFX OFF'
              }</span>
            </button>
          </div>
        </header>

        <main class="hud-stage" id="hud-stage">
          <section class="hero-command" id="hero-content" aria-label="Selected game details">
            <div class="hero-eyebrow">
              <div class="hero-counter" aria-label="Selected game number">
                <span class="odometer-viewport" id="odometer-viewport">
                  <span class="counter-current" id="counter-current">${GAMES[activeIndex].index}</span>
                </span>
                <span class="counter-sep">/</span>
                <span class="counter-total">${totalCount}</span>
              </div>

              <span class="genre-chip" id="hero-genre">
                <span class="genre-dot" aria-hidden="true"></span>
                <span id="hero-genre-text"></span>
              </span>
            </div>

            <div class="hero-kicker-row">
              <span class="kicker-code" id="hero-cart-code">${GAMES[activeIndex].cartCode}</span>
              <span class="kicker-sep" aria-hidden="true">//</span>
              <span class="kicker-chip" id="hero-kicker"></span>
            </div>

            <h1 class="hero-title" id="hero-title"></h1>
            <p class="hero-tagline" id="hero-tagline"></p>

            <div class="spec-strip" aria-hidden="true">
              <span class="spec-pill" id="spec-mode">${GAMES[activeIndex].modeTag}</span>
              <span class="spec-pill">16:9 HD STAGE</span>
              <span class="spec-pill spec-pill-accent">INSTANT PLAY</span>
            </div>

            <div class="hero-actions">
              <button type="button" class="btn-play" id="btn-play">
                <span class="btn-play-glow" aria-hidden="true"></span>
                <span class="btn-play-led" aria-hidden="true"></span>
                <span class="btn-play-icon">${iconPlay()}</span>
                <span>PLAY RIGHT HERE</span>
              </button>

              <a
                class="btn-fullscreen"
                id="btn-fullscreen"
                href="${GAMES[0].liveUrl}"
                target="_blank"
                rel="noopener noreferrer"
              >
                <span>OPEN NEW TAB</span>
                <span class="btn-icon">${iconExternal()}</span>
              </a>

              <a
                class="btn-source"
                id="btn-source"
                href="${GAMES[0].repoUrl}"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="View source on GitHub"
              >
                ${iconGitHub()}
                <span>Source</span>
              </a>
            </div>

            <div class="hud-hints" aria-hidden="true">
              <span class="hint-item">
                <kbd>&uarr;</kbd><kbd>&darr;</kbd><span class="hint-pill-scroll">SCROLL</span>
                <span>Dive Stack</span>
              </span>
              <span class="hint-item">
                <kbd>Enter</kbd>
                <span>Play</span>
              </span>
              <span class="hint-item">
                <kbd>G</kbd>
                <span>Vault</span>
              </span>
              <span class="hint-item">
                <span class="hint-pill-tag">MENU</span>
                <span>or</span>
                <kbd>Esc</kbd>
                <span>Exit</span>
              </span>
            </div>
          </section>

          <section class="cartridge-stage" id="cartridge-stage" aria-label="3D vertical cartridge stack">
            <div class="cart-stack-3d" id="cart-stack-3d">
              <button
                type="button"
                class="cart-peek cart-peek-prev"
                id="cart-peek-prev"
                aria-label="Previous game"
              >
                <img class="cart-peek-img" id="cart-peek-prev-img" alt="" decoding="sync" />
                <span class="cart-peek-scrim" aria-hidden="true"></span>
                <span class="cart-peek-meta">
                  <span class="cart-peek-arrow">${iconChevronUp()}</span>
                  <span class="cart-peek-index" id="cart-peek-prev-idx"></span>
                  <span class="cart-peek-title" id="cart-peek-prev-title"></span>
                </span>
              </button>

              <button
                type="button"
                class="cart-peek cart-peek-next"
                id="cart-peek-next"
                aria-label="Next game"
              >
                <img class="cart-peek-img" id="cart-peek-next-img" alt="" decoding="sync" />
                <span class="cart-peek-scrim" aria-hidden="true"></span>
                <span class="cart-peek-meta">
                  <span class="cart-peek-arrow">${iconChevronDown()}</span>
                  <span class="cart-peek-index" id="cart-peek-next-idx"></span>
                  <span class="cart-peek-title" id="cart-peek-next-title"></span>
                </span>
              </button>

              <div class="cart-eject-layer" id="cart-eject-layer" aria-hidden="true"></div>

              <div class="cart-hero-anchor" id="cart-hero-anchor">
                <div class="cart-hero" id="cart-hero" role="button" tabindex="0" aria-label="Launch selected game">
                  <div class="cart-rim-flash" id="cart-rim-flash" aria-hidden="true"></div>
                  <span class="cart-energy-ring" id="cart-energy-ring" aria-hidden="true"><span class="cart-energy-ring-spin"></span></span>
                  <span class="cart-edge-glow" id="cart-edge-glow" aria-hidden="true"></span>
                  <span class="cart-bezel-sweep" aria-hidden="true"><span class="cart-bezel-sweep-band" id="cart-bezel-sweep-band"></span></span>

                  <div class="cart-chassis-top">
                    <div class="cart-grip" aria-hidden="true">
                      <span></span><span></span><span></span><span></span><span></span>
                    </div>
                    <div class="cart-top-meta">
                      <span class="cart-led" aria-hidden="true"></span>
                      <span class="cart-serial" id="cart-serial">SLOT 01 // KFG-01A</span>
                    </div>
                    <span class="cart-badge-hd"><span class="cart-live-dot" aria-hidden="true"></span>LIVE ART</span>
                  </div>

                  <div class="cart-screen" id="cart-screen" style="${coverBackgroundCss(GAMES[activeIndex])}">
                    <div class="cart-art-stack" id="cart-art-stack"></div>
                    <img class="cart-chroma cart-chroma-r" id="cart-chroma-r" alt="" aria-hidden="true" decoding="async" />
                    <img class="cart-chroma cart-chroma-b" id="cart-chroma-b" alt="" aria-hidden="true" decoding="async" />

                    <span class="cart-holo" aria-hidden="true"></span>
                    <span class="cart-scanline" aria-hidden="true"></span>
                    <span class="cart-scanbeam" aria-hidden="true"></span>
                    <span class="cart-screen-edge" aria-hidden="true"></span>
                    <span class="cart-energy-pulse" id="cart-energy-pulse" aria-hidden="true"></span>
                    <span class="cart-sweep" id="cart-sweep" aria-hidden="true"></span>

                    <span class="cart-corner cart-corner-tl" aria-hidden="true"></span>
                    <span class="cart-corner cart-corner-tr" aria-hidden="true"></span>
                    <span class="cart-corner cart-corner-bl" aria-hidden="true"></span>
                    <span class="cart-corner cart-corner-br" aria-hidden="true"></span>

                    <div class="cart-launch-pill" aria-hidden="true">
                      ${iconPlay()}
                      <span>LAUNCH CARTRIDGE</span>
                    </div>
                  </div>

                  <div class="cart-chassis-bottom">
                    <span class="cart-bottom-title" id="cart-bottom-title">${GAMES[activeIndex].title}</span>
                    <div class="cart-vu" id="cart-vu" aria-hidden="true">${eqBarsHtml}</div>
                  </div>
                </div>

                <div class="cart-floor-glow" aria-hidden="true"></div>
              </div>
            </div>
          </section>

          <nav class="vertical-rail" id="vertical-rail" aria-label="Game stack navigator">
            <button
              type="button"
              class="rail-nav-btn rail-nav-prev"
              id="rail-prev"
              aria-label="Previous game"
              title="Previous game (Up)"
            >
              ${iconChevronUp()}
            </button>

            <div class="rail-track" id="rail-track" role="tablist" aria-orientation="vertical" aria-label="All ${GAMES.length} games">
              <span class="rail-indicator" id="rail-indicator" aria-hidden="true"><span class="rail-indicator-glow" id="rail-indicator-glow"></span></span>
            </div>

            <button
              type="button"
              class="rail-nav-btn rail-nav-next"
              id="rail-next"
              aria-label="Next game"
              title="Next game (Down)"
            >
              ${iconChevronDown()}
            </button>
          </nav>

          <button
            type="button"
            class="scroll-cue"
            id="scroll-cue"
            aria-label="Scroll or swipe down to next game"
          >
            <span class="scroll-cue-mouse" aria-hidden="true"><span class="scroll-cue-wheel"></span></span>
            <span class="scroll-cue-text-desktop">SCROLL / SWIPE DOWN</span>
            <span class="scroll-cue-text-mobile">SWIPE UP FOR NEXT</span>
            <span class="scroll-cue-chevrons" aria-hidden="true">${iconDoubleChevronDown()}</span>
          </button>
        </main>
      </div>

      <div class="vault-overlay" id="vault-overlay" aria-hidden="true" role="dialog" aria-modal="true" aria-label="All ${GAMES.length} games vault">
        <div class="vault-backdrop" id="vault-backdrop"></div>
        <div class="vault-panel">
          <div class="vault-header">
            <div class="vault-title-group">
              <span class="vault-kicker">KFG-OS CARTRIDGE VAULT</span>
              <h2 class="vault-heading">ALL ${GAMES.length} PLAYABLE TITLES</h2>
            </div>
            <button type="button" class="vault-close" id="vault-close" aria-label="Close vault">
              ${iconClose()}
              <span>CLOSE</span>
            </button>
          </div>
          <div class="vault-grid" id="vault-grid"></div>
        </div>
      </div>

      <div class="play-bar" id="play-bar" aria-hidden="true">
        <button type="button" class="play-menu-btn" id="btn-exit-play">
          ${iconMenu()}
          <span>MENU</span>
        </button>
        <div class="play-game-badge">
          <span class="play-live-dot" aria-hidden="true"></span>
          <span class="play-game-name" id="play-game-name"></span>
        </div>
        <button
          type="button"
          class="play-icon-btn"
          id="play-reload-btn"
          aria-label="Reload game"
          title="Reload game"
        >
          ${iconReload()}
        </button>
        <a
          class="play-icon-btn"
          id="play-ext-btn"
          href="${GAMES[0].liveUrl}"
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Open game in new tab"
          title="Open in new tab"
        >
          ${iconExternal()}
        </a>
      </div>
    </div>
  `;

  // DOM References
  const shell = document.getElementById('console-shell') as HTMLElement;
  const stageFrames = document.getElementById('stage-frames') as HTMLElement;
  const stageLoader = document.getElementById('stage-loader') as HTMLElement;
  const loaderTitle = document.getElementById('loader-title') as HTMLElement;
  const ambientCanvas = document.getElementById('ambient-canvas') as HTMLCanvasElement;
  const ambientFallback = document.getElementById('ambient-fallback') as HTMLElement;

  const brandHome = document.getElementById('brand-home') as HTMLAnchorElement;
  const topbarCartCode = document.getElementById('topbar-cart-code') as HTMLElement;
  const topbarEq = document.getElementById('topbar-eq') as HTMLElement;
  const cartVu = document.getElementById('cart-vu') as HTMLElement;
  const vaultTrigger = document.getElementById('vault-trigger') as HTMLButtonElement;
  const soundToggle = document.getElementById('sound-toggle') as HTMLButtonElement;
  const soundIcon = document.getElementById('sound-icon') as HTMLElement;
  const soundLabel = document.getElementById('sound-label') as HTMLElement;
  const gamepadBadge = document.getElementById('gamepad-badge') as HTMLElement;

  const hudStage = document.getElementById('hud-stage') as HTMLElement;
  const heroContent = document.getElementById('hero-content') as HTMLElement;
  const odometerViewport = document.getElementById('odometer-viewport') as HTMLElement;
  const heroGenreText = document.getElementById('hero-genre-text') as HTMLElement;
  const heroCartCode = document.getElementById('hero-cart-code') as HTMLElement;
  const heroKicker = document.getElementById('hero-kicker') as HTMLElement;
  const heroTitle = document.getElementById('hero-title') as HTMLElement;
  const heroTagline = document.getElementById('hero-tagline') as HTMLElement;
  const specMode = document.getElementById('spec-mode') as HTMLElement;

  const btnPlay = document.getElementById('btn-play') as HTMLButtonElement;
  const btnFullscreen = document.getElementById('btn-fullscreen') as HTMLAnchorElement;
  const btnSource = document.getElementById('btn-source') as HTMLAnchorElement;

  const cartHero = document.getElementById('cart-hero') as HTMLElement;
  const cartSerial = document.getElementById('cart-serial') as HTMLElement;
  const cartBottomTitle = document.getElementById('cart-bottom-title') as HTMLElement;
  const cartScreen = document.getElementById('cart-screen') as HTMLElement;
  const cartArtStack = document.getElementById('cart-art-stack') as HTMLElement;
  const cartEdgeGlow = document.getElementById('cart-edge-glow') as HTMLElement;
  const cartBezelSweepBand = document.getElementById('cart-bezel-sweep-band') as HTMLElement;
  const cartChromaR = document.getElementById('cart-chroma-r') as HTMLImageElement;
  const cartChromaB = document.getElementById('cart-chroma-b') as HTMLImageElement;
  const cartSweep = document.getElementById('cart-sweep') as HTMLElement;
  const cartEnergyPulse = document.getElementById('cart-energy-pulse') as HTMLElement;
  const cartRimFlash = document.getElementById('cart-rim-flash') as HTMLElement;
  const cartEjectLayer = document.getElementById('cart-eject-layer') as HTMLElement;
  const cartEnergyRing = document.getElementById('cart-energy-ring') as HTMLElement;
  const cartHeroAnchor = document.getElementById('cart-hero-anchor') as HTMLElement;
  const cartStack3d = document.getElementById('cart-stack-3d') as HTMLElement;
  const cartFloorGlow = cartHeroAnchor.querySelector('.cart-floor-glow') as HTMLElement;

  const cartPeekPrev = document.getElementById('cart-peek-prev') as HTMLButtonElement;
  const cartPeekPrevImg = document.getElementById('cart-peek-prev-img') as HTMLImageElement;
  const cartPeekPrevIdx = document.getElementById('cart-peek-prev-idx') as HTMLElement;
  const cartPeekPrevTitle = document.getElementById('cart-peek-prev-title') as HTMLElement;

  const cartPeekNext = document.getElementById('cart-peek-next') as HTMLButtonElement;
  const cartPeekNextImg = document.getElementById('cart-peek-next-img') as HTMLImageElement;
  const cartPeekNextIdx = document.getElementById('cart-peek-next-idx') as HTMLElement;
  const cartPeekNextTitle = document.getElementById('cart-peek-next-title') as HTMLElement;

  const railTrack = document.getElementById('rail-track') as HTMLElement;
  const railIndicator = document.getElementById('rail-indicator') as HTMLElement;
  const railIndicatorGlow = document.getElementById('rail-indicator-glow') as HTMLElement;
  const railPrev = document.getElementById('rail-prev') as HTMLButtonElement;
  const railNext = document.getElementById('rail-next') as HTMLButtonElement;
  const scrollCue = document.getElementById('scroll-cue') as HTMLButtonElement;

  const vaultOverlay = document.getElementById('vault-overlay') as HTMLElement;
  const vaultBackdrop = document.getElementById('vault-backdrop') as HTMLElement;
  const vaultClose = document.getElementById('vault-close') as HTMLButtonElement;
  const vaultGrid = document.getElementById('vault-grid') as HTMLElement;

  const playBar = document.getElementById('play-bar') as HTMLElement;
  const btnExitPlay = document.getElementById('btn-exit-play') as HTMLButtonElement;
  const playGameName = document.getElementById('play-game-name') as HTMLElement;
  const playReloadBtn = document.getElementById('play-reload-btn') as HTMLButtonElement;
  const playExtBtn = document.getElementById('play-ext-btn') as HTMLAnchorElement;

  const allEqBars = [
    ...Array.from(topbarEq.querySelectorAll<HTMLElement>('.eq-bar')),
    ...Array.from(cartVu.querySelectorAll<HTMLElement>('.eq-bar')),
  ];

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = window.matchMedia('(pointer: fine)').matches;
  // Touch / iOS compositing-safe mode. Applied in the same task as the first
  // render (before first paint) so no layer is ever promoted then demoted by it.
  // It removes every blend-mode / filter layer over the art, flattens the 3D
  // stack into plain z-index order and turns on the mobile choreography.
  const touchFx = !finePointer || isAppleTouchWebKit();
  shell.classList.toggle('is-touch-fx', touchFx);

  // =========================================================================
  // COVER ART: eager preload + decode of ALL covers, kept alive for the session
  // =========================================================================
  // The hero screen holds one pre-decoded <img> per game. Their src never
  // changes after startup; a switch only flips which layer is shown, so iOS
  // never has to re-upload/decode a texture while the cartridge is flying.
  const coverReady: boolean[] = GAMES.map(() => false);
  const artLayers: HTMLImageElement[] = GAMES.map((game, idx) => {
    const img = document.createElement('img');
    img.className = 'cart-art-img';
    img.alt = `${game.title} gameplay screenshot`;
    img.decoding = 'sync';
    img.draggable = false;
    img.style.objectPosition = game.artFocus ?? '50% 50%';
    img.setAttribute('aria-hidden', idx === activeIndex ? 'false' : 'true');
    if (idx === activeIndex) img.classList.add('is-shown');
    cartArtStack.appendChild(img);
    return img;
  });

  const coverPromises: Promise<void>[] = GAMES.map(() => Promise.resolve());
  {
    // Active cover first, then fan outward so neighbours are ready soonest
    const order: number[] = [activeIndex];
    for (let d = 1; order.length < GAMES.length; d++) {
      order.push(wrapIndex(activeIndex + d));
      if (order.length < GAMES.length) order.push(wrapIndex(activeIndex - d));
    }
    const uniqueOrder = Array.from(new Set(order));
    uniqueOrder.forEach((idx) => {
      const img = artLayers[idx];
      img.src = GAMES[idx].cover;
      const markReady = () => {
        coverReady[idx] = img.complete && img.naturalWidth > 0;
      };
      // decode() keeps the bitmap decoded for this element; the element (and
      // so the decoded image) stays referenced for the whole session.
      const decoded: Promise<void> =
        typeof img.decode === 'function' ? img.decode() : Promise.reject(new Error('no decode'));
      coverPromises[idx] = decoded.then(markReady).catch(
        () =>
          new Promise<void>((resolve) => {
            if (img.complete) {
              markReady();
              resolve();
              return;
            }
            img.addEventListener(
              'load',
              () => {
                markReady();
                resolve();
              },
              { once: true }
            );
            img.addEventListener('error', () => resolve(), { once: true });
          })
      );
    });
  }

  function whenCoverReady(idx: number): Promise<void> {
    return coverPromises[idx];
  }

  // JS-driven opacity fade (no CSS transition → no transient layer promotion)
  function fadeInLayer(el: HTMLElement, durationMs: number, done: () => void): void {
    if (reducedMotion) {
      el.style.opacity = '';
      done();
      return;
    }
    const start = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / durationMs);
      el.style.opacity = String(1 - Math.pow(1 - t, 3));
      if (t < 1) window.requestAnimationFrame(step);
      else {
        el.style.opacity = '';
        done();
      }
    };
    window.requestAnimationFrame(step);
  }

  let artVisibleIdx = activeIndex;
  let artSwapToken = 0;

  function setHeroArt(idx: number): void {
    const token = ++artSwapToken;
    // Static fallback under the layers is always the target cover
    setCoverBackground(cartScreen, GAMES[idx]);

    const commit = () => {
      artLayers.forEach((layer, i) => {
        const on = i === idx;
        layer.classList.toggle('is-shown', on);
        layer.classList.remove('is-top');
        layer.style.opacity = '';
        layer.setAttribute('aria-hidden', on ? 'false' : 'true');
      });
      artVisibleIdx = idx;
    };

    if (idx === artVisibleIdx || coverReady[idx]) {
      commit();
      return;
    }

    // Not decoded yet (only possible in the first moments on a slow network):
    // keep the current art painted, park the new layer on top at 0 opacity,
    // and crossfade it in the moment it is decoded. Never a bare screen.
    artLayers.forEach((layer, i) => {
      if (i !== artVisibleIdx && i !== idx) {
        layer.classList.remove('is-shown', 'is-top');
        layer.style.opacity = '';
      }
    });
    const target = artLayers[idx];
    target.style.opacity = '0';
    target.classList.add('is-shown', 'is-top');
    void whenCoverReady(idx).then(() => {
      if (token !== artSwapToken) return;
      fadeInLayer(target, 200, () => {
        if (token === artSwapToken) commit();
      });
    });
  }

  // Peeks: swap src only once the cover is decoded; the background fallback
  // under the <img> already shows the target art in the meantime.
  const peekSwapTokens = new WeakMap<HTMLImageElement, number>();
  function setPeekArt(peek: HTMLElement, img: HTMLImageElement, game: GameEntry): void {
    const idx = GAMES.indexOf(game);
    setCoverBackground(peek, game);
    img.alt = `${game.title} cover art`;
    img.style.objectPosition = game.artFocus ?? '50% 45%';
    const token = (peekSwapTokens.get(img) ?? 0) + 1;
    peekSwapTokens.set(img, token);
    if (img.getAttribute('src') === game.cover) return;
    if (coverReady[idx] || !img.getAttribute('src')) {
      img.src = game.cover;
      return;
    }
    void whenCoverReady(idx).then(() => {
      if (peekSwapTokens.get(img) === token) img.src = game.cover;
    });
  }

  // =========================================================================
  // MOTION HELPERS
  // =========================================================================

  // One-shot boot choreography. Applied in the same task as the first render,
  // so the first paint already shows the intro start state (no flash), and it
  // is pure CSS so nothing waits on JS. Removed once every stage has landed.
  if (!reducedMotion) {
    shell.classList.add('is-intro');
    window.setTimeout(() => shell.classList.remove('is-intro'), 1900);
  }

  // Restartable Web Animations "kicks" (no forced reflow; a new kick cleanly
  // replaces the previous one on the same element during rapid scrolling).
  const runningKicks = new WeakMap<Element, Animation>();
  function kick(el: Element | null, keyframes: Keyframe[], options: KeyframeAnimationOptions): void {
    if (!el || reducedMotion || typeof el.animate !== 'function') return;
    runningKicks.get(el)?.cancel();
    runningKicks.set(el, el.animate(keyframes, options));
  }

  // Tactile tap ripple from the exact pointer position
  function attachRipple(el: HTMLElement): void {
    if (reducedMotion) return;
    el.addEventListener(
      'pointerdown',
      (e) => {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        const rect = el.getBoundingClientRect();
        const size = Math.max(rect.width, rect.height) * 2.2;
        const ripple = document.createElement('span');
        ripple.className = 'btn-ripple';
        ripple.setAttribute('aria-hidden', 'true');
        ripple.style.width = `${size}px`;
        ripple.style.height = `${size}px`;
        ripple.style.left = `${e.clientX - rect.left - size / 2}px`;
        ripple.style.top = `${e.clientY - rect.top - size / 2}px`;
        el.appendChild(ripple);
        ripple.addEventListener('animationend', () => ripple.remove(), { once: true });
        window.setTimeout(() => ripple.remove(), 900);
      },
      { passive: true }
    );
  }

  // Unlock WebAudio on first user gesture
  const unlockAudioOnce = () => {
    audio.unlock();
    window.removeEventListener('pointerdown', unlockAudioOnce);
    window.removeEventListener('keydown', unlockAudioOnce);
    window.removeEventListener('touchstart', unlockAudioOnce);
  };
  window.addEventListener('pointerdown', unlockAudioOnce, { passive: true });
  window.addEventListener('keydown', unlockAudioOnce, { passive: true });
  window.addEventListener('touchstart', unlockAudioOnce, { passive: true });

  // Build Right-Edge Vertical Rail (Mini-Cover Pills on Desktop, Sleek Edge Ticks on Mobile)
  const railItems: HTMLButtonElement[] = GAMES.map((game, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'rail-item';
    btn.setAttribute('role', 'tab');
    btn.setAttribute('aria-selected', idx === activeIndex ? 'true' : 'false');
    btn.setAttribute('aria-label', `${game.index} ${game.title} (${game.genre})`);
    btn.dataset.index = String(idx);
    btn.style.setProperty('--rail-i', String(idx));
    btn.style.setProperty('--rail-accent', game.accent);
    btn.style.setProperty('--rail-accent-rgb', game.accentRgb);
    btn.style.setProperty('--rail-accent-2', game.accentSecondary);

    btn.innerHTML = `
      <span class="rail-tooltip" aria-hidden="true">
        <span class="rail-tooltip-idx">${game.index}</span>
        <span class="rail-tooltip-title">${game.title}</span>
      </span>
      <span class="rail-pill">
        <img
          class="rail-thumb"
          src="${game.cover}"
          alt=""
          loading="eager"
          decoding="async"
          style="object-position: ${game.artFocus ?? '50% 45%'}"
        />
        <span class="rail-thumb-scrim" aria-hidden="true"></span>
        <span class="rail-idx">${game.index}</span>
      </span>
      <span class="rail-tick" aria-hidden="true"></span>
    `;

    btn.addEventListener('mouseenter', () => {
      if (!isPlaying && !isVaultOpen && idx !== activeIndex) {
        audio.playHover();
      }
    });

    btn.addEventListener('click', () => {
      if (isPlaying) return;
      if (idx === activeIndex) {
        enterPlayMode();
      } else {
        const dir = idx > activeIndex ? 1 : -1;
        selectGame(idx, { playSound: true, direction: dir });
      }
    });

    railTrack.appendChild(btn);
    return btn;
  });

  // Bumped on vault scroll so cached tilt rects get re-measured
  let vaultScrollEpoch = 0;
  vaultGrid.addEventListener('scroll', () => {
    vaultScrollEpoch += 1;
  }, { passive: true });

  // Build Vault cards
  const vaultCards: HTMLButtonElement[] = GAMES.map((game, idx) => {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'vault-card';
    card.style.setProperty('--card-accent', game.accent);
    card.style.setProperty('--card-accent-rgb', game.accentRgb);
    card.innerHTML = `
      <div class="vault-card-art">
        <img src="${game.cover}" alt="${game.title} gameplay art" loading="lazy" decoding="async" />
        <span class="vault-card-index">${game.index}</span>
        <span class="vault-card-code">${game.cartCode}</span>
      </div>
      <div class="vault-card-body">
        <span class="vault-card-genre">${game.genre}</span>
        <span class="vault-card-title">${game.title}</span>
      </div>
    `;
    card.addEventListener('mouseenter', () => {
      if (isVaultOpen) audio.playHover();
    });

    // Desktop: 3D tilt + spotlight/border light that track the cursor.
    // Rect is cached on enter (and dropped on grid scroll) so the tilt never
    // feeds back into its own measurement.
    if (finePointer && !reducedMotion) {
      let rect: DOMRect | null = null;
      let rectEpoch = -1;
      card.addEventListener('pointerenter', () => {
        rect = card.getBoundingClientRect();
        rectEpoch = vaultScrollEpoch;
        card.classList.add('is-tilting');
      });
      card.addEventListener(
        'pointermove',
        (e) => {
          if (!rect || rectEpoch !== vaultScrollEpoch) {
            rect = card.getBoundingClientRect();
            rectEpoch = vaultScrollEpoch;
          }
          const lx = Math.min(1, Math.max(0, (e.clientX - rect.left) / Math.max(1, rect.width)));
          const ly = Math.min(1, Math.max(0, (e.clientY - rect.top) / Math.max(1, rect.height)));
          card.style.setProperty('--mx', `${(lx * 100).toFixed(1)}%`);
          card.style.setProperty('--my', `${(ly * 100).toFixed(1)}%`);
          card.style.setProperty('--rx', `${((0.5 - ly) * 10).toFixed(2)}deg`);
          card.style.setProperty('--ry', `${((lx - 0.5) * 12).toFixed(2)}deg`);
        },
        { passive: true }
      );
      card.addEventListener('pointerleave', () => {
        rect = null;
        card.classList.remove('is-tilting');
        card.style.setProperty('--rx', '0deg');
        card.style.setProperty('--ry', '0deg');
      });
    }

    card.addEventListener('click', () => {
      const dir = idx >= activeIndex ? 1 : -1;
      setVaultOpen(false, false);
      selectGame(idx, { playSound: true, direction: dir });
    });
    vaultGrid.appendChild(card);
    return card;
  });

  // IntersectionObserver-driven staggered vault reveal. Cards visible when the
  // vault opens cascade in behind the panel; cards scrolled into view later
  // (2-column phone grid) pop in as they arrive.
  const canRevealVault = !reducedMotion && 'IntersectionObserver' in window;
  let vaultOpenedAt = 0;
  const vaultRevealObserver: IntersectionObserver | null = canRevealVault
    ? new IntersectionObserver(
        (entries, observer) => {
          const arriving = entries
            .filter((entry) => entry.isIntersecting)
            .map((entry) => entry.target as HTMLElement)
            .sort((a, b) => vaultCards.indexOf(a as HTMLButtonElement) - vaultCards.indexOf(b as HTMLButtonElement));
          const isOpeningBatch = performance.now() - vaultOpenedAt < 260;
          arriving.forEach((card, order) => {
            const delay = isOpeningBatch ? 90 + Math.min(order, 9) * 42 : Math.min(order, 4) * 50;
            card.style.setProperty('--reveal-delay', `${delay}ms`);
            card.classList.add('is-revealed');
            observer.unobserve(card);
          });
        },
        { root: vaultGrid, threshold: 0.12 }
      )
    : null;

  function replayVaultReveal(): void {
    if (!vaultRevealObserver) return;
    vaultOpenedAt = performance.now();
    vaultRevealObserver.disconnect();
    vaultGrid.classList.add('is-armed');
    vaultCards.forEach((card) => {
      card.classList.remove('is-revealed');
      vaultRevealObserver.observe(card);
    });
  }

  // WebGL Textured Light-Field + Velocity Warp Stage
  const initialGame = GAMES[activeIndex];
  const ambient: AmbientShaderController = createAmbientShader(ambientCanvas, ambientFallback, {
    cover: initialGame.cover,
    accentVec3: initialGame.accentVec3,
    accentSecondaryVec3: initialGame.accentSecondaryVec3,
    shaderMood: initialGame.shaderMood,
  });

  // Live iframe stage (mounted ONLY on demand when pressing PLAY RIGHT HERE)
  const liveStage = new LiveStageManager(stageFrames, {
    onLoadingChange(loading, game) {
      if (!isPlaying) {
        stageLoader.classList.remove('is-loading');
        return;
      }
      loaderTitle.textContent = game.title;
      stageLoader.classList.toggle('is-loading', loading);
    },
  });

  // 3D Vertical Spring-Damper Physics Engine for Hero Cartridge Slab + Live Drag Follow
  const spring = {
    // 3D pointer tilt
    tiltRx: 0,
    tiltRy: 0,
    vTiltRx: 0,
    vTiltRy: 0,
    targetTiltRx: 0,
    targetTiltRy: 0,
    // Vertical kinetic stack spring (Y offset px, Z depth px, pitch rotateX deg, scale)
    y: 0,
    vy: 0,
    z: 0,
    vz: 0,
    rx: 0,
    vrx: 0,
    scale: 1,
    vScale: 0,
    // Touch sideways drift (x offset px, roll deg) released from a drag
    x: 0,
    vx: 0,
    rz: 0,
    vrz: 0,
    // Interactive holographic highlight coords
    holoX: 50,
    holoY: 50,
  };

  // Tactile press spring (0 = released, 1 = fully pressed)
  let press = 0;
  let pressTarget = 0;

  // Latest pointer position; tilt is resolved once per frame inside tickPhysics
  let pointerClientX = 0;
  let pointerClientY = 0;
  let pointerDirty = false;

  // Live touch drag state
  let isDragging = false;
  let dragY = 0; // signed vertical drag in px (<0 = swiping up toward next, >0 = swiping down toward prev)
  let dragVelocityY = 0; // px / ms
  let dragX = 0; // signed horizontal finger drift in px (touch tilt only)
  let dragArmed = false;
  const SWIPE_COMMIT_PX = 52;

  let physRafId = 0;
  let lastPhysTime = performance.now();

  function applyPeekTransforms(dragNorm: number): void {
    if (reducedMotion) return;
    // dragNorm < 0 => swiping UP => next game rises up & scales closer to center!
    // dragNorm > 0 => swiping DOWN => prev game drops down & scales closer to center!
    const isMobileViewport = window.innerWidth <= 860;
    const baseY = isMobileViewport ? 73 : 66;
    const baseZ = isMobileViewport ? -140 : -190;
    const baseRx = isMobileViewport ? 32 : 34;

    const nextPull = Math.max(0, -dragNorm);
    const prevPull = Math.max(0, dragNorm);

    const prevY = -baseY + prevPull * 32 - nextPull * 14;
    const prevZ = baseZ + prevPull * 115 - nextPull * 45;
    const prevRx = baseRx - prevPull * 24 + nextPull * 8;
    const prevScale = 0.83 + prevPull * 0.14 - nextPull * 0.06;
    const prevOpacity = Math.min(0.95, Math.max(0.18, 0.48 + prevPull * 0.45 - nextPull * 0.22));

    const nextY = baseY - nextPull * 32 + prevPull * 14;
    const nextZ = baseZ + nextPull * 115 - prevPull * 45;
    const nextRx = -baseRx + nextPull * 24 - prevPull * 8;
    const nextScale = 0.83 + nextPull * 0.14 - prevPull * 0.06;
    const nextOpacity = Math.min(0.95, Math.max(0.18, 0.48 + nextPull * 0.45 - prevPull * 0.22));

    cartPeekPrev.style.setProperty('--peek-y', `${prevY.toFixed(2)}%`);
    cartPeekPrev.style.setProperty('--peek-z', `${prevZ.toFixed(1)}px`);
    cartPeekPrev.style.setProperty('--peek-rx', `${prevRx.toFixed(2)}deg`);
    cartPeekPrev.style.setProperty('--peek-scale', prevScale.toFixed(4));
    cartPeekPrev.style.setProperty('--peek-opacity', prevOpacity.toFixed(3));

    cartPeekNext.style.setProperty('--peek-y', `${nextY.toFixed(2)}%`);
    cartPeekNext.style.setProperty('--peek-z', `${nextZ.toFixed(1)}px`);
    cartPeekNext.style.setProperty('--peek-rx', `${nextRx.toFixed(2)}deg`);
    cartPeekNext.style.setProperty('--peek-scale', nextScale.toFixed(4));
    cartPeekNext.style.setProperty('--peek-opacity', nextOpacity.toFixed(3));

    if (touchFx) {
      // The pulled neighbour "lights up" as it is dragged into view
      cartPeekPrev.style.setProperty('--peek-dim', Math.max(0, 0.34 - prevPull * 0.3).toFixed(3));
      cartPeekNext.style.setProperty('--peek-dim', Math.max(0, 0.34 - nextPull * 0.3).toFixed(3));
    }
  }

  function resetPeekTransforms(): void {
    cartPeekPrev.style.removeProperty('--peek-y');
    cartPeekPrev.style.removeProperty('--peek-z');
    cartPeekPrev.style.removeProperty('--peek-rx');
    cartPeekPrev.style.removeProperty('--peek-scale');
    cartPeekPrev.style.removeProperty('--peek-opacity');

    cartPeekNext.style.removeProperty('--peek-y');
    cartPeekNext.style.removeProperty('--peek-z');
    cartPeekNext.style.removeProperty('--peek-rx');
    cartPeekNext.style.removeProperty('--peek-scale');
    cartPeekNext.style.removeProperty('--peek-opacity');
    cartPeekPrev.style.removeProperty('--peek-dim');
    cartPeekNext.style.removeProperty('--peek-dim');
  }

  function spawnEjectingCartridge(
    outgoingGame: GameEntry,
    direction: number,
    fromState?: EjectFromState
  ): void {
    if (reducedMotion) return;

    // Limit concurrent ghosts during ultra-rapid scrolling so DOM stays silky fast
    while (cartEjectLayer.children.length >= 2) {
      cartEjectLayer.firstElementChild?.remove();
    }

    const ghost = document.createElement('div');
    ghost.className = 'cart-eject-card';
    ghost.style.setProperty('--eject-accent', outgoingGame.accent);
    ghost.style.setProperty('--eject-accent-rgb', outgoingGame.accentRgb);

    const startY = fromState ? fromState.y : 0;
    const startZ = fromState ? fromState.z : 0;
    const startRx = fromState ? fromState.rx : 0;
    const startScale = fromState ? fromState.scale : 1;

    // Direction > 0 (next game coming from bottom): outgoing tilts back & rockets UP into depth vault
    // Direction < 0 (prev game coming from top): outgoing tilts back & rockets DOWN into depth vault
    const isCompact = window.innerWidth < 768;
    const endY = (direction >= 0 ? -1 : 1) * (isCompact ? 255 : 325);
    const endZ = isCompact ? -260 : -300;
    const endRx = direction >= 0 ? 44 : -44;
    const endScale = 0.72;

    ghost.style.setProperty('--eject-start-y', `${startY.toFixed(1)}px`);
    ghost.style.setProperty('--eject-start-z', `${startZ.toFixed(1)}px`);
    ghost.style.setProperty('--eject-start-rx', `${startRx.toFixed(2)}deg`);
    ghost.style.setProperty('--eject-start-scale', startScale.toFixed(4));
    ghost.style.setProperty('--eject-end-y', `${endY}px`);
    ghost.style.setProperty('--eject-end-z', `${endZ}px`);
    ghost.style.setProperty('--eject-end-rx', `${endRx}deg`);
    ghost.style.setProperty('--eject-end-scale', String(endScale));

    ghost.innerHTML = `
      <div class="cart-chassis-top">
        <div class="cart-grip"><span></span><span></span><span></span><span></span><span></span></div>
        <div class="cart-top-meta">
          <span class="cart-led"></span>
          <span class="cart-serial">SLOT ${outgoingGame.index} // ${outgoingGame.cartCode}</span>
        </div>
        <span class="cart-badge-hd">EJECT</span>
      </div>
      <div class="cart-screen" style="${coverBackgroundCss(outgoingGame)}">
        <span class="cart-scanline"></span>
      </div>
      <div class="cart-chassis-bottom">
        <span class="cart-bottom-title">${outgoingGame.title}</span>
      </div>
      <span class="cart-eject-dim"></span>
    `;

    cartEjectLayer.appendChild(ghost);
    // Force layout then trigger transition animation
    void ghost.offsetWidth;
    ghost.classList.add('is-ejecting');

    window.setTimeout(() => {
      ghost.remove();
    }, 470);
  }

  function triggerVerticalIncomingSpring(direction: number, velocityBoost = 1.0): void {
    if (reducedMotion) return;
    const boost = Math.max(0.85, Math.min(1.5, velocityBoost));
    // Direction > 0 => incoming rockets up from below; Direction < 0 => rockets down from above
    const sign = direction >= 0 ? 1 : -1;

    // Slightly deeper launch point + harder pitch = more mass on arrival.
    // Touch gets an even deeper launch so the arrival reads on a phone.
    const depth = touchFx ? 1.2 : 1;
    spring.y = sign * 205 * depth;
    spring.vy = -sign * 440 * boost * depth;
    spring.z = -210 * depth;
    spring.vz = 600 * boost * depth;
    spring.rx = -sign * 31 * (touchFx ? 1.15 : 1);
    spring.vrx = sign * 125 * boost;
    spring.scale = touchFx ? 0.78 : 0.82;
    spring.vScale = 1.0 * boost;
    // The drag's sideways drift left with the ejected cartridge
    spring.x = 0;
    spring.vx = 0;
    spring.rz = 0;
    spring.vrz = 0;
    if (touchFx) {
      spring.tiltRy = 0;
      spring.vTiltRy = 0;
    }

    ensurePhysLoop();
  }

  // Arrival "impact": camera-shake on the stack, floor-glow shockwave, energy
  // ring flare and peeks that flow along the travel direction instead of
  // snapping. All transform/opacity via WAAPI on independent properties, so
  // none of it fights the JS-driven cartridge transform.
  function triggerStackImpact(direction: number, velocityBoost = 1.0): void {
    if (reducedMotion) return;
    const s = direction >= 0 ? 1 : -1;
    const amp = 3.2 * Math.max(0.85, Math.min(1.5, velocityBoost));

    kick(
      cartStack3d,
      [
        { translate: '0 0' },
        { translate: `0 ${(-s * amp).toFixed(2)}px`, offset: 0.22 },
        { translate: `0 ${(s * amp * 0.55).toFixed(2)}px`, offset: 0.5 },
        { translate: `0 ${(-s * amp * 0.2).toFixed(2)}px`, offset: 0.76 },
        { translate: '0 0' },
      ],
      { duration: 320, delay: 80, easing: 'linear' }
    );

    kick(
      cartFloorGlow,
      [
        { scale: '1.35 2', opacity: 1 },
        { scale: '1 1', opacity: 1 },
      ],
      { duration: 620, delay: 70, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' }
    );

    kick(cartEnergyRing, [{ opacity: 1 }, { opacity: 1, offset: 0.35 }, {}], {
      duration: 900,
      easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
    });

    // NEXT: content flows upward — the new "prev" peek emerges from the hero
    // slot, the new "next" peek rises in from deeper below. PREV mirrors it.
    const fromHero = s > 0 ? cartPeekPrev : cartPeekNext;
    const fromDeep = s > 0 ? cartPeekNext : cartPeekPrev;
    const fromDeepImg = s > 0 ? cartPeekNextImg : cartPeekPrevImg;
    const glide = 'cubic-bezier(0.16, 1, 0.3, 1)';
    kick(fromHero, [{ translate: `0 ${s * 58}%` }, { translate: '0 0' }], {
      duration: 540,
      easing: glide,
    });
    if (touchFx) {
      // Fade the whole peek (its own permanent layer) instead of animating the
      // <img> inside it, which would promote/demote a texture over the art.
      kick(fromDeep, [{ translate: `0 ${s * 40}%`, opacity: 0 }, { translate: '0 0' }], {
        duration: 600,
        easing: glide,
      });
      return;
    }
    kick(fromDeep, [{ translate: `0 ${s * 40}%` }, { translate: '0 0' }], {
      duration: 600,
      easing: glide,
    });
    kick(
      fromDeepImg,
      [
        { opacity: 0, scale: '1.18' },
        { opacity: 1, scale: '1' },
      ],
      { duration: 460, easing: glide }
    );
  }

  // Touch lock-in: neon border pulse + light sweep across the whole bezel.
  // Both targets are permanently composited (will-change in CSS) and use plain
  // gradients, so nothing over the art changes layer state or blend mode.
  function triggerTouchLockInFX(): void {
    kick(
      cartRimFlash,
      [
        { opacity: 0, transform: 'scale(0.992)' },
        { opacity: 1, transform: 'scale(1.012)', offset: 0.16 },
        { opacity: 0.35, transform: 'scale(1.026)', offset: 0.46 },
        { opacity: 0.85, transform: 'scale(1.034)', offset: 0.6 },
        { opacity: 0, transform: 'scale(1.06)' },
      ],
      { duration: 760, delay: 110, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
    );
    kick(
      cartBezelSweepBand,
      [
        { opacity: 0, transform: 'translate3d(-105%, 0, 0)' },
        { opacity: 1, transform: 'translate3d(-72%, 0, 0)', offset: 0.14 },
        { opacity: 1, transform: 'translate3d(64%, 0, 0)', offset: 0.8 },
        { opacity: 0, transform: 'translate3d(105%, 0, 0)' },
      ],
      { duration: 640, delay: 150, easing: 'cubic-bezier(0.45, 0, 0.2, 1)' }
    );
  }

  function triggerLockInFX(): void {
    if (reducedMotion) return;

    if (touchFx) {
      triggerTouchLockInFX();
      return;
    }

    // 1. Diagonal holographic specular light-sweep
    cartSweep.classList.remove('is-sweeping');
    void cartSweep.offsetWidth;
    cartSweep.classList.add('is-sweeping');

    // 2. Chromatic aberration RGB ghost flash + scanline energy pulse
    cartEnergyPulse.classList.remove('is-pulsing');
    void cartEnergyPulse.offsetWidth;
    cartEnergyPulse.classList.add('is-pulsing');

    cartHero.classList.remove('is-chroma-burst');
    void cartHero.offsetWidth;
    cartHero.classList.add('is-chroma-burst');

    // 3. Accent rim-glow flash synced to incoming game's accents
    cartRimFlash.classList.remove('is-flashing');
    void cartRimFlash.offsetWidth;
    cartRimFlash.classList.add('is-flashing');

    window.clearTimeout(lockFlashTimer);
    lockFlashTimer = window.setTimeout(() => {
      cartHero.classList.remove('is-chroma-burst');
    }, 360);
  }

  function updateEqualizer(nowSec: number): void {
    const enabled = audio.isEnabled();
    const baseLevel = enabled ? 0.18 + vuPulseEnergy * 0.82 : 0.08;
    for (let i = 0; i < allEqBars.length; i++) {
      const bar = allEqBars[i];
      const idx = i % 8;
      if (!enabled) {
        bar.style.transform = 'scaleY(0.14)';
        continue;
      }
      const wave =
        0.5 +
        0.32 * Math.sin(nowSec * (4.2 + idx * 0.55) + idx * 1.1) +
        0.18 * Math.cos(nowSec * (7.1 - idx * 0.4) + idx * 0.7);
      const height = Math.max(0.14, Math.min(1, baseLevel * (0.45 + wave * 0.85)));
      bar.style.transform = `scaleY(${height.toFixed(3)})`;
    }
  }

  const tickPhysics = (now: number) => {
    physRafId = 0;
    const dt = Math.min(0.036, Math.max(0.001, (now - lastPhysTime) / 1000));
    lastPhysTime = now;

    if (isPlaying) return;

    vuPulseEnergy = Math.max(0, vuPulseEnergy - dt * 2.1);
    updateEqualizer(now * 0.001);

    if (!reducedMotion) {
      if (isDragging) {
        // Live drag-follow 3D physics
        const clampedDrag = Math.max(-220, Math.min(220, dragY));
        const dragNorm = clampedDrag / 180; // roughly -1.2 to +1.2
        // Touch: rubber-band resistance so the slab feels heavy under the finger
        const resistedY = touchFx
          ? Math.sign(clampedDrag) * 150 * (1 - Math.exp(-Math.abs(clampedDrag) / 150))
          : clampedDrag * 0.72;
        const dragRx = -dragNorm * (touchFx ? 24 : 22);
        const dragZ = -Math.abs(dragNorm) * (touchFx ? 120 : 95);
        const dragScale = 1 - Math.abs(dragNorm) * (touchFx ? 0.11 : 0.085);
        // Sideways finger drift adds a little yaw/roll (touch only)
        const dragXNorm = touchFx ? Math.max(-1, Math.min(1, dragX / 170)) : 0;
        const dragRy = dragXNorm * 8;
        const dragRz = -dragXNorm * 2.4 + dragNorm * dragXNorm * 1.2;
        const dragTx = dragXNorm * 12;

        spring.y = resistedY;
        spring.z = dragZ;
        spring.rx = dragRx;
        spring.scale = dragScale;
        spring.vy = 0;
        spring.vz = 0;
        spring.vrx = 0;
        spring.vScale = 0;
        // Sideways drift hands off to springs so release settles, never snaps
        spring.x = dragTx;
        spring.vx = 0;
        spring.rz = dragRz;
        spring.vrz = 0;
        spring.tiltRy = dragRy;
        spring.vTiltRy = 0;

        cartHero.style.transform = `translate3d(${dragTx.toFixed(2)}px, ${resistedY.toFixed(2)}px, ${dragZ.toFixed(
          1
        )}px) rotateX(${dragRx.toFixed(2)}deg) rotateY(${dragRy.toFixed(2)}deg) rotateZ(${dragRz.toFixed(
          2
        )}deg) scale(${dragScale.toFixed(4)})`;
        cartHero.style.setProperty('--cover-parallax-y', `${(-dragNorm * 14).toFixed(2)}px`);
        cartHero.style.setProperty('--holo-y', `${(50 + dragNorm * 35).toFixed(1)}%`);

        if (touchFx) {
          // Edge glow charges up toward the commit threshold, "armed" past it
          const progress = Math.min(1, Math.abs(dragY) / SWIPE_COMMIT_PX);
          cartEdgeGlow.style.setProperty('--drag-p', progress.toFixed(3));
          const armed = progress >= 1;
          if (armed !== dragArmed) {
            dragArmed = armed;
            cartEdgeGlow.classList.toggle('is-armed', armed);
          }
        }

        applyPeekTransforms(dragNorm);
      } else {
        // Underdamped snappy spring-overshoot for vertical stack settlement
        const kPos = 240;
        const cPos = 18.5;
        const kRot = 215;
        const cRot = 16.5;
        const kScale = 260;
        const cScale = 19.5;

        const ay = -spring.y * kPos - spring.vy * cPos;
        spring.vy += ay * dt;
        spring.y += spring.vy * dt;

        const az = -spring.z * kPos - spring.vz * cPos;
        spring.vz += az * dt;
        spring.z += spring.vz * dt;

        const arx = -spring.rx * kRot - spring.vrx * cRot;
        spring.vrx += arx * dt;
        spring.rx += spring.vrx * dt;

        // Press squash: rest scale dips while held, then springs back with overshoot
        press += (pressTarget - press) * (1 - Math.exp(-dt * 26));
        const restScale = 1 - press * 0.035;

        const aScale = (restScale - spring.scale) * kScale - spring.vScale * cScale;
        spring.vScale += aScale * dt;
        spring.scale += spring.vScale * dt;

        // Resolve pointer → tilt once per frame (layout is clean here, before writes).
        // Over the cartridge: strong local tilt + spotlight at the cursor.
        // Elsewhere: gentle global parallax toward the cursor.
        if (finePointer && pointerDirty) {
          pointerDirty = false;
          const r = cartHeroAnchor.getBoundingClientRect();
          const inside =
            pointerClientX >= r.left &&
            pointerClientX <= r.right &&
            pointerClientY >= r.top &&
            pointerClientY <= r.bottom;
          if (inside) {
            const lx = (pointerClientX - r.left) / Math.max(1, r.width);
            const ly = (pointerClientY - r.top) / Math.max(1, r.height);
            spring.targetTiltRy = (lx - 0.5) * 2 * 11;
            spring.targetTiltRx = -(ly - 0.5) * 2 * 8.5;
            spring.holoX = lx * 100;
            spring.holoY = ly * 100;
          } else {
            const nx = (pointerClientX / Math.max(1, window.innerWidth) - 0.5) * 2;
            const ny = (pointerClientY / Math.max(1, window.innerHeight) - 0.5) * 2;
            spring.targetTiltRy = nx * 6;
            spring.targetTiltRx = -ny * 4.6;
            spring.holoX = 50 + nx * 38;
            spring.holoY = 50 + ny * 38;
          }
        }

        // Desktop hover pointer tilt springs
        const kTilt = 165;
        const cTilt = 16;
        spring.vTiltRx += ((spring.targetTiltRx - spring.tiltRx) * kTilt - spring.vTiltRx * cTilt) * dt;
        spring.vTiltRy += ((spring.targetTiltRy - spring.tiltRy) * kTilt - spring.vTiltRy * cTilt) * dt;
        spring.tiltRx += spring.vTiltRx * dt;
        spring.tiltRy += spring.vTiltRy * dt;

        // Subtle organic floating breathe on fine pointers
        const idleRx = finePointer ? Math.sin(now * 0.0011) * 0.95 : 0;
        const idleRy = finePointer ? Math.cos(now * 0.00085) * 1.25 : 0;

        const totalRx = spring.rx + spring.tiltRx + idleRx;
        const totalRy = spring.tiltRy + idleRy;
        const coverParallaxY = Math.max(-18, Math.min(18, -spring.y * 0.08));

        if (touchFx) {
          // Released sideways drift + roll settle with the same springy feel
          spring.vx += (-spring.x * kPos - spring.vx * cPos) * dt;
          spring.x += spring.vx * dt;
          spring.vrz += (-spring.rz * kRot - spring.vrz * cRot) * dt;
          spring.rz += spring.vrz * dt;
          cartHero.style.transform = `translate3d(${spring.x.toFixed(2)}px, ${spring.y.toFixed(
            2
          )}px, ${spring.z.toFixed(1)}px) rotateX(${totalRx.toFixed(2)}deg) rotateY(${totalRy.toFixed(
            2
          )}deg) rotateZ(${spring.rz.toFixed(2)}deg) scale(${spring.scale.toFixed(4)})`;
        } else {
          cartHero.style.transform = `translate3d(0, ${spring.y.toFixed(2)}px, ${spring.z.toFixed(
            1
          )}px) rotateX(${totalRx.toFixed(2)}deg) rotateY(${totalRy.toFixed(2)}deg) scale(${spring.scale.toFixed(
            4
          )})`;
        }
        cartHero.style.setProperty('--cover-parallax-y', `${coverParallaxY.toFixed(2)}px`);
        cartHero.style.setProperty('--holo-x', `${spring.holoX.toFixed(1)}%`);
        cartHero.style.setProperty('--holo-y', `${spring.holoY.toFixed(1)}%`);
      }
    }

    physRafId = window.requestAnimationFrame(tickPhysics);
  };

  function ensurePhysLoop(): void {
    if (isPlaying || physRafId) return;
    lastPhysTime = performance.now();
    physRafId = window.requestAnimationFrame(tickPhysics);
  }

  // Odometer vertical rolling index counter
  function updateOdometer(nextLabel: string, direction: number, animate: boolean): void {
    window.clearTimeout(odometerTimer);

    if (!animate || reducedMotion) {
      odometerViewport.innerHTML = `<span class="counter-current" id="counter-current">${nextLabel}</span>`;
      return;
    }

    const currentEl = odometerViewport.querySelector('.counter-current') as HTMLElement | null;
    const prevText = currentEl ? currentEl.textContent ?? nextLabel : nextLabel;

    odometerViewport.innerHTML = '';

    const outgoing = document.createElement('span');
    outgoing.className = `counter-digit counter-outgoing ${direction >= 0 ? 'dir-next' : 'dir-prev'}`;
    outgoing.textContent = prevText;

    const incoming = document.createElement('span');
    incoming.className = `counter-current counter-incoming ${direction >= 0 ? 'dir-next' : 'dir-prev'}`;
    incoming.id = 'counter-current';
    incoming.textContent = nextLabel;

    odometerViewport.appendChild(outgoing);
    odometerViewport.appendChild(incoming);

    odometerTimer = window.setTimeout(() => {
      outgoing.remove();
      incoming.classList.remove('counter-incoming', 'dir-next', 'dir-prev');
    }, 340);
  }

  function updateCartridgeVisuals(game: GameEntry, immediate: boolean): void {
    cartSerial.textContent = `SLOT ${game.index} // ${game.cartCode}`;
    cartBottomTitle.textContent = game.title;

    // Hero cover: flip to the pre-decoded layer (no src reassignment)
    setHeroArt(activeIndex);

    // RGB chromatic ghost layers only exist on the desktop path; on touch they
    // are display:none and never receive a src.
    if (!touchFx) {
      cartChromaR.src = game.cover;
      cartChromaB.src = game.cover;
    }

    // Update neighboring 3D vertical peek cartridges (Prev above, Next below)
    const prevGame = GAMES[wrapIndex(activeIndex - 1)];
    const nextGame = GAMES[wrapIndex(activeIndex + 1)];

    setPeekArt(cartPeekPrev, cartPeekPrevImg, prevGame);
    cartPeekPrevIdx.textContent = prevGame.index;
    cartPeekPrevTitle.textContent = prevGame.title;
    cartPeekPrev.style.setProperty('--peek-accent', prevGame.accent);
    cartPeekPrev.style.setProperty('--peek-accent-rgb', prevGame.accentRgb);

    setPeekArt(cartPeekNext, cartPeekNextImg, nextGame);
    cartPeekNextIdx.textContent = nextGame.index;
    cartPeekNextTitle.textContent = nextGame.title;
    cartPeekNext.style.setProperty('--peek-accent', nextGame.accent);
    cartPeekNext.style.setProperty('--peek-accent-rgb', nextGame.accentRgb);

    if (!immediate) {
      triggerLockInFX();
    }
  }

  function applyTheme(
    game: GameEntry,
    direction: number,
    triggerSweep: boolean,
    velocityBoost = 1.0
  ): void {
    const docStyle = document.documentElement.style;
    docStyle.setProperty('--accent', game.accent);
    docStyle.setProperty('--accent-rgb', game.accentRgb);
    docStyle.setProperty('--accent-2', game.accentSecondary);
    docStyle.setProperty('--accent-2-rgb', game.accentSecondaryRgb);
    docStyle.setProperty('--accent-ink', game.accentInk);

    ambient.setTheme(
      {
        cover: game.cover,
        accentVec3: game.accentVec3,
        accentSecondaryVec3: game.accentSecondaryVec3,
        shaderMood: game.shaderMood,
      },
      direction,
      triggerSweep,
      velocityBoost
    );
  }

  function updateHero(game: GameEntry, direction: number, animate: boolean): void {
    updateOdometer(game.index, direction, animate);
    topbarCartCode.textContent = game.cartCode;
    heroGenreText.textContent = game.genre;
    heroCartCode.textContent = game.cartCode;
    heroKicker.textContent = game.kicker;
    specMode.textContent = game.modeTag;

    heroTitle.classList.toggle('is-long-title', game.title.length >= 20);
    heroTitle.innerHTML = '';
    heroTitle.appendChild(renderAnimatedTitle(game.title));
    heroTagline.textContent = game.tagline;

    btnFullscreen.href = game.liveUrl;
    btnSource.href = game.repoUrl;
    playGameName.textContent = game.title;
    playExtBtn.href = game.liveUrl;

    vaultCards.forEach((card, idx) => {
      card.classList.toggle('is-active', idx === activeIndex);
    });

    heroContent.style.setProperty('--enter-dir', direction >= 0 ? '1' : '-1');

    if (animate) {
      // User-driven switch: never inherit the boot-sequence stagger offset
      heroContent.style.setProperty('--intro-delay', '0ms');
      heroContent.classList.remove('is-entering');
      void heroContent.offsetWidth;
      heroContent.classList.add('is-entering');
    } else {
      heroContent.classList.add('is-entering');
    }
  }

  let railIndicatorPos = -1;
  function syncRail(): void {
    railItems.forEach((item, idx) => {
      const selected = idx === activeIndex;
      item.classList.toggle('is-active', selected);
      item.classList.toggle('is-passed', idx < activeIndex);
      item.setAttribute('aria-selected', selected ? 'true' : 'false');
    });

    // Mobile edge rail: one glowing indicator that slides (CSS transform
    // transition) to the active slot, stretching and flaring on the way.
    const prevPos = railIndicatorPos;
    railIndicatorPos = activeIndex;
    railTrack.style.setProperty('--rail-pos', String(activeIndex));
    if (prevPos >= 0 && prevPos !== activeIndex) {
      const travel = Math.min(1, Math.abs(activeIndex - prevPos) / 4);
      kick(
        railIndicator,
        [
          { scale: '1 1' },
          { scale: `${(0.72 - travel * 0.1).toFixed(2)} ${(1.55 + travel * 0.9).toFixed(2)}`, offset: 0.32 },
          { scale: '1.22 0.82', offset: 0.68 },
          { scale: '1 1' },
        ],
        { duration: 560, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
      );
      kick(
        railIndicatorGlow,
        [{ opacity: 1, scale: '1.9' }, { opacity: 0.45, scale: '1' }],
        { duration: 700, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' }
      );
    }
  }

  function dismissScrollCue(): void {
    if (hasNavigated) return;
    hasNavigated = true;
    scrollCue.classList.add('is-dismissed');
  }

  function selectGame(
    index: number,
    options: {
      playSound?: boolean;
      immediate?: boolean;
      updateHash?: boolean;
      direction?: number;
      velocityBoost?: number;
      ejectFrom?: EjectFromState;
    } = {}
  ): void {
    const prevIndex = activeIndex;
    const prevGame = GAMES[prevIndex];
    const wrapped = wrapIndex(index);
    const changed = wrapped !== prevIndex;
    const dir = options.direction ?? (wrapped >= prevIndex ? 1 : -1);
    const velocityBoost = options.velocityBoost ?? 1.0;

    activeIndex = wrapped;
    const game = GAMES[activeIndex];

    if (changed && !options.immediate) {
      dismissScrollCue();
      spawnEjectingCartridge(prevGame, dir, options.ejectFrom);
      triggerVerticalIncomingSpring(dir, velocityBoost);
      triggerStackImpact(dir, velocityBoost);
    }

    if (options.playSound && changed) {
      audio.playNavigate(dir, activeIndex);
    }

    applyTheme(game, dir, !options.immediate && changed, velocityBoost);
    updateCartridgeVisuals(game, Boolean(options.immediate));
    updateHero(game, dir, !options.immediate && changed);
    syncRail();

    if (options.updateHash !== false) {
      const nextHash = `#${game.id}`;
      if (window.location.hash !== nextHash) {
        window.history.replaceState(null, '', nextHash);
      }
    }
  }

  function setVaultOpen(open: boolean, playSound = true): void {
    if (isPlaying || isVaultOpen === open) return;
    isVaultOpen = open;
    if (open) replayVaultReveal();
    shell.classList.toggle('is-vault-open', open);
    vaultOverlay.setAttribute('aria-hidden', open ? 'false' : 'true');
    vaultTrigger.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (playSound) {
      audio.playVaultToggle(open);
    }
  }

  function enterPlayMode(): void {
    if (isPlaying) return;
    if (isVaultOpen) setVaultOpen(false, false);
    isPlaying = true;
    const game = GAMES[activeIndex];
    audio.playLaunch();

    if (physRafId) {
      cancelAnimationFrame(physRafId);
      physRafId = 0;
    }

    pressTarget = 0;
    press = 0;
    cartHero.classList.remove('is-pressed');
    shell.classList.add('is-playing');
    playBar.setAttribute('aria-hidden', 'false');
    ambient.setPlayMode(true);

    liveStage.launchGame(game);
    liveStage.setInteractive(true);
  }

  function exitPlayMode(): void {
    if (!isPlaying) return;
    isPlaying = false;
    audio.playReturn();

    stageLoader.classList.remove('is-loading');
    shell.classList.remove('is-playing');
    playBar.setAttribute('aria-hidden', 'true');
    liveStage.unload();
    ambient.setPlayMode(false);
    ensurePhysLoop();
  }

  function reloadPlayMode(): void {
    if (!isPlaying) return;
    audio.playNavigate(1, activeIndex);
    liveStage.launchGame(GAMES[activeIndex]);
    liveStage.setInteractive(true);
  }

  function toggleSound(): void {
    const enabled = audio.toggle();
    soundToggle.setAttribute('aria-pressed', enabled ? 'true' : 'false');
    soundIcon.innerHTML = enabled ? iconSoundOn() : iconSoundOff();
    soundLabel.textContent = enabled ? 'SFX ON' : 'SFX OFF';
    updateEqualizer(performance.now() * 0.001);
  }

  // Pointer reactivity for WebGL light-field and 3D Cartridge subtle tilt (desktop fine pointer)
  if (!reducedMotion && finePointer) {
    window.addEventListener(
      'pointermove',
      (e) => {
        if (isPlaying || isVaultOpen || isDragging) return;
        const normX = e.clientX / Math.max(1, window.innerWidth);
        const normY = 1 - e.clientY / Math.max(1, window.innerHeight);
        ambient.setPointer(normX, normY);

        // Tilt + spotlight are resolved per frame in tickPhysics
        pointerClientX = e.clientX;
        pointerClientY = e.clientY;
        pointerDirty = true;
      },
      { passive: true }
    );

    document.documentElement.addEventListener('pointerleave', () => {
      pointerDirty = false;
      spring.targetTiltRx = 0;
      spring.targetTiltRy = 0;
      spring.holoX = 50;
      spring.holoY = 50;
    });
  }

  // Event bindings
  brandHome.addEventListener('click', (e) => {
    e.preventDefault();
    if (isPlaying) exitPlayMode();
    if (isVaultOpen) setVaultOpen(false, false);
    if (activeIndex !== 0) {
      selectGame(0, { playSound: true, direction: -1 });
    }
  });

  soundToggle.addEventListener('click', () => toggleSound());
  vaultTrigger.addEventListener('click', () => setVaultOpen(!isVaultOpen));
  vaultClose.addEventListener('click', () => setVaultOpen(false));
  vaultBackdrop.addEventListener('click', () => setVaultOpen(false));

  btnPlay.addEventListener('click', () => enterPlayMode());
  btnExitPlay.addEventListener('click', () => exitPlayMode());
  playReloadBtn.addEventListener('click', () => reloadPlayMode());

  cartHero.addEventListener('click', () => {
    if (!isPlaying && !isVaultOpen && !suppressClickAfterDrag) {
      enterPlayMode();
    }
  });
  cartHero.addEventListener('keydown', (e) => {
    if ((e.key === 'Enter' || e.key === ' ') && !isPlaying && !isVaultOpen) {
      e.preventDefault();
      enterPlayMode();
    }
  });
  cartHero.addEventListener('mouseenter', () => {
    if (!isPlaying && !isVaultOpen) audio.playHover();
  });

  // Tactile press: squash + spotlight at the touch point, pop on release
  cartHero.addEventListener(
    'pointerdown',
    (e) => {
      if (isPlaying || isVaultOpen) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      pressTarget = 1;
      cartHero.classList.add('is-pressed');
      if (!finePointer) {
        const r = cartHeroAnchor.getBoundingClientRect();
        spring.holoX = ((e.clientX - r.left) / Math.max(1, r.width)) * 100;
        spring.holoY = ((e.clientY - r.top) / Math.max(1, r.height)) * 100;
      }
    },
    { passive: true }
  );

  const releasePress = (withPop: boolean) => {
    if (pressTarget === 0) return;
    pressTarget = 0;
    cartHero.classList.remove('is-pressed');
    if (withPop && !reducedMotion && !isDragging) {
      spring.vScale += 0.6;
    }
    if (!finePointer) {
      spring.holoX = 50;
      spring.holoY = 50;
    }
  };
  cartHero.addEventListener('pointerup', () => releasePress(true), { passive: true });
  cartHero.addEventListener('pointercancel', () => releasePress(false), { passive: true });
  cartHero.addEventListener('pointerleave', () => releasePress(false), { passive: true });

  attachRipple(btnPlay);
  attachRipple(btnFullscreen);
  attachRipple(btnSource);
  attachRipple(btnExitPlay);

  // Tactile PLAY press: sinks while held (CSS .is-pressing), springs back with
  // an overshoot pop on release. Uses the independent `scale` property so it
  // composes with the existing hover/active `transform` rules.
  if (!reducedMotion) {
    const releasePlay = (pop: boolean) => {
      if (!btnPlay.classList.contains('is-pressing')) return;
      btnPlay.classList.remove('is-pressing');
      if (pop) {
        kick(
          btnPlay,
          [
            { scale: '0.94' },
            { scale: '1.055', offset: 0.42 },
            { scale: '0.99', offset: 0.74 },
            { scale: '1' },
          ],
          { duration: 420, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
        );
      }
    };
    btnPlay.addEventListener(
      'pointerdown',
      (e) => {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        runningKicks.get(btnPlay)?.cancel();
        btnPlay.classList.add('is-pressing');
      },
      { passive: true }
    );
    btnPlay.addEventListener('pointerup', () => releasePlay(true), { passive: true });
    btnPlay.addEventListener('pointercancel', () => releasePlay(false), { passive: true });
    btnPlay.addEventListener('pointerleave', () => releasePlay(false), { passive: true });
  }

  const stepPrev = () => {
    if (isPlaying || isVaultOpen) return;
    selectGame(activeIndex - 1, { playSound: true, direction: -1 });
  };
  const stepNext = () => {
    if (isPlaying || isVaultOpen) return;
    selectGame(activeIndex + 1, { playSound: true, direction: 1 });
  };

  railPrev.addEventListener('click', stepPrev);
  railNext.addEventListener('click', stepNext);
  cartPeekPrev.addEventListener('click', stepPrev);
  cartPeekNext.addEventListener('click', stepNext);
  scrollCue.addEventListener('click', stepNext);

  // Full Vertical Keyboard Navigation (Up/Down, W/S, J/K, PageUp/PageDown, Home/End, 1-9/0, Enter, Esc, M, G)
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (isPlaying) {
        e.preventDefault();
        exitPlayMode();
      } else if (isVaultOpen) {
        e.preventDefault();
        setVaultOpen(false);
      }
      return;
    }

    if (isPlaying) return;

    const target = e.target as HTMLElement | null;
    const isTyping =
      target &&
      (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);
    if (isTyping) return;

    if (e.key === 'g' || e.key === 'G') {
      e.preventDefault();
      setVaultOpen(!isVaultOpen);
      return;
    }

    if (e.key === 'm' || e.key === 'M') {
      e.preventDefault();
      toggleSound();
      return;
    }

    if (isVaultOpen) return;

    // Direct 1-9 (plus 0 for 10) cartridge jump
    if (!e.metaKey && !e.ctrlKey && !e.altKey) {
      if (e.key >= '1' && e.key <= '9') {
        const targetIdx = Number(e.key) - 1;
        if (targetIdx < GAMES.length) {
          e.preventDefault();
          selectGame(targetIdx, {
            playSound: true,
            direction: targetIdx >= activeIndex ? 1 : -1,
          });
          return;
        }
      } else if (e.key === '0' && GAMES.length >= 10) {
        e.preventDefault();
        selectGame(9, { playSound: true, direction: 9 >= activeIndex ? 1 : -1 });
        return;
      }
    }

    if (
      e.key === 'ArrowDown' ||
      e.key === 's' ||
      e.key === 'S' ||
      e.key === 'j' ||
      e.key === 'J' ||
      e.key === 'PageDown'
    ) {
      e.preventDefault();
      selectGame(activeIndex + 1, { playSound: true, direction: 1 });
    } else if (
      e.key === 'ArrowUp' ||
      e.key === 'w' ||
      e.key === 'W' ||
      e.key === 'k' ||
      e.key === 'K' ||
      e.key === 'PageUp'
    ) {
      e.preventDefault();
      selectGame(activeIndex - 1, { playSound: true, direction: -1 });
    } else if (e.key === 'Home') {
      e.preventDefault();
      selectGame(0, { playSound: true, direction: -1 });
    } else if (e.key === 'End') {
      e.preventDefault();
      selectGame(GAMES.length - 1, { playSound: true, direction: 1 });
    } else if (e.key === 'Enter' || e.key === ' ') {
      if (target && (target.tagName === 'A' || target.tagName === 'BUTTON' || target === cartHero)) {
        return;
      }
      e.preventDefault();
      enterPlayMode();
    }
  });

  // =========================================================================
  // SMART DESKTOP VERTICAL WHEEL / TRACKPAD MOMENTUM CONTROLLER
  // Prevents trackpad inertia from skipping 3 games while keeping rapid flicks crisp!
  // =========================================================================
  let wheelAccum = 0;
  let lastWheelEventAt = 0;
  let lastWheelTriggerAt = 0;
  let lastWheelAbsDelta = 0;
  let wheelTailLocked = false;
  let wheelLockedDir = 0;

  window.addEventListener(
    'wheel',
    (e) => {
      if (isPlaying || isVaultOpen) return;
      e.preventDefault();

      // Normalize deltaMode (pixels vs lines vs pages)
      let dy = e.deltaY;
      if (e.deltaMode === 1) dy *= 32;
      else if (e.deltaMode === 2) dy *= 240;

      // Ignore tiny jitter
      if (Math.abs(dy) < 1.5) return;

      const now = performance.now();
      const gap = now - lastWheelEventAt;
      const sinceTrigger = now - lastWheelTriggerAt;
      const absDelta = Math.abs(dy);
      const dir = dy > 0 ? 1 : -1;

      // Reset gesture state if user paused scrolling or reversed direction
      if (gap > 115 || (wheelLockedDir !== 0 && dir !== wheelLockedDir)) {
        wheelAccum = 0;
        wheelTailLocked = false;
        wheelLockedDir = 0;
      }

      // If we just fired a step, filter out decaying macOS trackpad inertia tail
      if (wheelTailLocked) {
        // Unlock early if a fresh acceleration spike arrives (user actively flicked again!)
        const isFreshImpulse =
          sinceTrigger >= 200 && absDelta > lastWheelAbsDelta * 1.42 && absDelta >= 24;
        // Or if discrete mouse wheel ticks steadily arrive spaced out
        const isDiscreteWheelTick = sinceTrigger >= 250 && absDelta >= 48;

        if (!isFreshImpulse && !isDiscreteWheelTick) {
          lastWheelEventAt = now;
          lastWheelAbsDelta = absDelta;
          return;
        }
        wheelTailLocked = false;
        wheelAccum = 0;
      }

      lastWheelEventAt = now;
      lastWheelAbsDelta = absDelta;
      wheelAccum += dy;

      // Subtle tactile live nudge during sub-threshold trackpad scroll
      if (!reducedMotion && !isDragging) {
        const microNudge = Math.max(-22, Math.min(22, -wheelAccum * 0.45));
        spring.y += (microNudge - spring.y) * 0.25;
        spring.rx += (microNudge * 0.14 - spring.rx) * 0.25;
      }

      if (Math.abs(wheelAccum) >= 34 && sinceTrigger >= 185) {
        const velocityBoost = Math.min(1.5, Math.max(0.95, absDelta / 70));
        wheelAccum = 0;
        lastWheelTriggerAt = now;
        wheelTailLocked = true;
        wheelLockedDir = dir;

        selectGame(activeIndex + dir, {
          playSound: true,
          direction: dir,
          velocityBoost,
        });
      }
    },
    { passive: false }
  );

  // =========================================================================
  // MOBILE & TOUCH VERTICAL SWIPE WITH LIVE DRAG-FOLLOW 3D PHYSICS
  // Swipe UP => Next game (+1), Swipe DOWN => Prev game (-1)
  // =========================================================================
  let touchActive = false;
  let touchStartX = 0;
  let touchStartY = 0;
  let lastTouchY = 0;
  let lastTouchTime = 0;
  let suppressClickAfterDrag = false;

  hudStage.addEventListener(
    'touchstart',
    (e) => {
      if (isPlaying || isVaultOpen || e.touches.length !== 1) return;
      const target = e.target as HTMLElement | null;
      // Don't hijack touches starting on the slim right rail buttons
      if (target && target.closest('.vertical-rail')) return;

      touchActive = true;
      isDragging = false;
      dragY = 0;
      dragX = 0;
      dragVelocityY = 0;
      touchStartX = e.touches[0].clientX;
      touchStartY = e.touches[0].clientY;
      lastTouchY = touchStartY;
      lastTouchTime = performance.now();
    },
    { passive: true }
  );

  hudStage.addEventListener(
    'touchmove',
    (e) => {
      if (!touchActive || isPlaying || isVaultOpen || e.touches.length !== 1) return;
      const curX = e.touches[0].clientX;
      const curY = e.touches[0].clientY;
      const dx = curX - touchStartX;
      const dy = curY - touchStartY;

      if (!isDragging) {
        // Commit to vertical drag once finger moves >= 9px predominantly vertically
        if (Math.abs(dy) >= 9 && Math.abs(dy) >= Math.abs(dx) * 0.85) {
          releasePress(false);
          isDragging = true;
          cartHero.classList.add('is-dragging');
          cartPeekPrev.classList.add('is-dragging');
          cartPeekNext.classList.add('is-dragging');
        } else if (Math.abs(dx) > 16 && Math.abs(dx) > Math.abs(dy) * 1.4) {
          // Horizontal gesture — abort vertical drag
          touchActive = false;
          return;
        }
      }

      if (isDragging) {
        if (e.cancelable) e.preventDefault();
        const now = performance.now();
        const dtMs = Math.max(4, now - lastTouchTime);
        const instantVel = (curY - lastTouchY) / dtMs;
        dragVelocityY = dragVelocityY * 0.45 + instantVel * 0.55;
        lastTouchY = curY;
        lastTouchTime = now;
        dragY = dy;
        dragX = dx;

        ambient.setDragImpulse(Math.max(-1, Math.min(1, dy / 190)));
      }
    },
    { passive: false }
  );

  const finishTouchDrag = (cancelled: boolean) => {
    if (!touchActive) return;
    touchActive = false;

    if (!isDragging) return;

    const finalDragY = dragY;
    const finalVelY = dragVelocityY;
    const ejectSnapshot: EjectFromState = {
      y: spring.y,
      z: spring.z,
      rx: spring.rx,
      scale: spring.scale,
    };

    isDragging = false;
    dragY = 0;
    dragX = 0;
    dragVelocityY = 0;
    if (touchFx) {
      cartEdgeGlow.style.setProperty('--drag-p', '0');
      if (dragArmed) {
        dragArmed = false;
        cartEdgeGlow.classList.remove('is-armed');
      }
    }
    cartHero.classList.remove('is-dragging');
    cartPeekPrev.classList.remove('is-dragging');
    cartPeekNext.classList.remove('is-dragging');
    resetPeekTransforms();
    ambient.setDragImpulse(0);

    suppressClickAfterDrag = true;
    window.setTimeout(() => {
      suppressClickAfterDrag = false;
    }, 120);

    const passedDistance = Math.abs(finalDragY) >= SWIPE_COMMIT_PX;
    const passedVelocity = Math.abs(finalDragY) >= 18 && Math.abs(finalVelY) >= 0.36;

    if (!cancelled && (passedDistance || passedVelocity)) {
      // Natural vertical feed: swipe UP (finalDragY < 0) => NEXT (+1), swipe DOWN => PREV (-1)
      const dir = finalDragY < 0 ? 1 : -1;
      const velocityBoost = Math.min(1.5, Math.max(0.95, Math.abs(finalVelY) * 1.15));
      selectGame(activeIndex + dir, {
        playSound: true,
        direction: dir,
        velocityBoost,
        ejectFrom: ejectSnapshot,
      });
    } else if (Math.abs(finalDragY) > 18) {
      // Snap cleanly back to center
      audio.playSnapBack();
      if (touchFx) {
        kick(
          cartRimFlash,
          [
            { opacity: 0.7, transform: 'scale(1.02)' },
            { opacity: 0, transform: 'scale(1)' },
          ],
          { duration: 420, delay: 60, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
        );
      }
    }
  };

  hudStage.addEventListener('touchend', () => finishTouchDrag(false), { passive: true });
  hudStage.addEventListener('touchcancel', () => finishTouchDrag(true), { passive: true });

  // Hash navigation
  window.addEventListener('hashchange', () => {
    const idx = getInitialIndex();
    if (idx !== activeIndex) {
      if (isPlaying) exitPlayMode();
      if (isVaultOpen) setVaultOpen(false, false);
      selectGame(idx, {
        playSound: false,
        updateHash: false,
        direction: idx > activeIndex ? 1 : -1,
      });
    }
  });

  // Gamepad controller support
  const gamepad = new GamepadController({
    onNavigate(delta) {
      if (!isPlaying && !isVaultOpen) {
        selectGame(activeIndex + delta, { playSound: true, direction: delta });
      }
    },
    onPlay() {
      if (!isPlaying && !isVaultOpen) enterPlayMode();
    },
    onReturn() {
      if (isPlaying) {
        exitPlayMode();
      } else if (isVaultOpen) {
        setVaultOpen(false);
      }
    },
    onConnectionChange(connected) {
      gamepadBadge.hidden = !connected;
    },
  });

  // Initial mount
  selectGame(activeIndex, { immediate: true, playSound: false });
  ensurePhysLoop();

  window.addEventListener('beforeunload', () => {
    if (physRafId) cancelAnimationFrame(physRafId);
    gamepad.destroy();
    liveStage.destroy();
    ambient.destroy();
  });
}

mountApp();
