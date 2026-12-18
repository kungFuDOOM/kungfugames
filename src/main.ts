import './styles.css';
import { GAMES, GITHUB_ORG_URL, type GameEntry } from './data/games';
import {
  iconBrandMark,
  iconChevronLeft,
  iconChevronRight,
  iconClose,
  iconExternal,
  iconGamepad,
  iconGitHub,
  iconMenu,
  iconPlay,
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
      charSpan.style.setProperty('--char-i', String(charIndex));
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

function wrapIndex(idx: number): number {
  return ((idx % GAMES.length) + GAMES.length) % GAMES.length;
}

function mountApp(): void {
  const root = document.getElementById('app');
  if (!root) return;

  const totalCount = String(GAMES.length).padStart(2, '0');
  let activeIndex = getInitialIndex();
  let isPlaying = false;
  let isVaultOpen = false;
  let lastWheelAt = 0;
  let activeScreenSlot = 0;
  let vuPulseEnergy = 0.28;

  const audio = new ConsoleAudio((strength) => {
    vuPulseEnergy = Math.min(1.0, Math.max(vuPulseEnergy, strength));
  });

  const ledSegmentsHtml = GAMES.map(
    (g, idx) =>
      `<button type="button" class="led-seg" data-led-idx="${idx}" aria-label="Jump to ${g.index} ${g.title}" title="${g.index} ${g.title}"></button>`
  ).join('');

  const eqBarsHtml = Array.from({ length: 8 }, (_, i) => `<span class="eq-bar" style="--bar-i:${i}"></span>`).join('');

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
            <span class="telemetry-chip">KFG-OS 01</span>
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
              <span class="vault-label">PLAYABLE</span>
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
                <span class="counter-current" id="counter-current">01</span>
                <span class="counter-sep">/</span>
                <span class="counter-total">${totalCount}</span>
              </div>

              <div class="slot-leds" id="slot-leds" role="group" aria-label="Quick cartridge slot selector">
                ${ledSegmentsHtml}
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
                <kbd>&larr;</kbd><kbd>&rarr;</kbd><kbd>1-9</kbd>
                <span>Browse</span>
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

          <section class="cartridge-stage" id="cartridge-stage" aria-label="3D cartridge showcase">
            <div class="cart-deck-3d" id="cart-deck-3d">
              <button
                type="button"
                class="cart-peek cart-peek-prev"
                id="cart-peek-prev"
                aria-label="Select previous game"
              >
                <img class="cart-peek-img" id="cart-peek-prev-img" alt="" decoding="async" />
                <span class="cart-peek-scrim" aria-hidden="true"></span>
                <span class="cart-peek-index" id="cart-peek-prev-idx"></span>
              </button>

              <button
                type="button"
                class="cart-peek cart-peek-next"
                id="cart-peek-next"
                aria-label="Select next game"
              >
                <img class="cart-peek-img" id="cart-peek-next-img" alt="" decoding="async" />
                <span class="cart-peek-scrim" aria-hidden="true"></span>
                <span class="cart-peek-index" id="cart-peek-next-idx"></span>
              </button>

              <div class="cart-hero-anchor" id="cart-hero-anchor">
                <div class="cart-hero" id="cart-hero" role="button" tabindex="0" aria-label="Launch selected game">
                  <div class="cart-chassis-top">
                    <div class="cart-grip" aria-hidden="true">
                      <span></span><span></span><span></span><span></span><span></span>
                    </div>
                    <div class="cart-top-meta">
                      <span class="cart-led" aria-hidden="true"></span>
                      <span class="cart-serial" id="cart-serial">SLOT 01 // KFG-01A</span>
                    </div>
                    <span class="cart-badge-hd">LIVE ART</span>
                  </div>

                  <div class="cart-screen" id="cart-screen">
                    <div class="cart-art-slot is-active" id="cart-art-slot-0">
                      <img class="cart-art-img" id="cart-art-img-0" alt="" decoding="async" />
                    </div>
                    <div class="cart-art-slot" id="cart-art-slot-1">
                      <img class="cart-art-img" id="cart-art-img-1" alt="" decoding="async" />
                    </div>

                    <span class="cart-holo" aria-hidden="true"></span>
                    <span class="cart-scanline" aria-hidden="true"></span>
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

                <button
                  type="button"
                  class="mobile-stage-arrow mobile-stage-prev"
                  id="mobile-prev"
                  aria-label="Previous game"
                >
                  ${iconChevronLeft()}
                </button>
                <button
                  type="button"
                  class="mobile-stage-arrow mobile-stage-next"
                  id="mobile-next"
                  aria-label="Next game"
                >
                  ${iconChevronRight()}
                </button>
              </div>
            </div>
          </section>
        </main>

        <nav class="dock-section" aria-label="Game cartridge library">
          <div class="dock-shell">
            <button
              type="button"
              class="dock-arrow dock-arrow-prev"
              id="dock-prev"
              aria-label="Previous game"
            >
              ${iconChevronLeft()}
            </button>

            <div class="dock-viewport">
              <div class="dock-track" id="dock-track" role="tablist" aria-label="Games"></div>
            </div>

            <button
              type="button"
              class="dock-arrow dock-arrow-next"
              id="dock-next"
              aria-label="Next game"
            >
              ${iconChevronRight()}
            </button>
          </div>
        </nav>
      </div>

      <div class="vault-overlay" id="vault-overlay" aria-hidden="true" role="dialog" aria-modal="true" aria-label="All 11 games vault">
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
        <a
          class="play-ext-btn"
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

  const heroContent = document.getElementById('hero-content') as HTMLElement;
  const counterCurrent = document.getElementById('counter-current') as HTMLElement;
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
  const cartSweep = document.getElementById('cart-sweep') as HTMLElement;
  const cartArtSlots = [
    document.getElementById('cart-art-slot-0') as HTMLElement,
    document.getElementById('cart-art-slot-1') as HTMLElement,
  ];
  const cartArtImgs = [
    document.getElementById('cart-art-img-0') as HTMLImageElement,
    document.getElementById('cart-art-img-1') as HTMLImageElement,
  ];
  const cartPeekPrev = document.getElementById('cart-peek-prev') as HTMLButtonElement;
  const cartPeekPrevImg = document.getElementById('cart-peek-prev-img') as HTMLImageElement;
  const cartPeekPrevIdx = document.getElementById('cart-peek-prev-idx') as HTMLElement;
  const cartPeekNext = document.getElementById('cart-peek-next') as HTMLButtonElement;
  const cartPeekNextImg = document.getElementById('cart-peek-next-img') as HTMLImageElement;
  const cartPeekNextIdx = document.getElementById('cart-peek-next-idx') as HTMLElement;
  const mobilePrev = document.getElementById('mobile-prev') as HTMLButtonElement;
  const mobileNext = document.getElementById('mobile-next') as HTMLButtonElement;

  const dockTrack = document.getElementById('dock-track') as HTMLElement;
  const dockPrev = document.getElementById('dock-prev') as HTMLButtonElement;
  const dockNext = document.getElementById('dock-next') as HTMLButtonElement;

  const vaultOverlay = document.getElementById('vault-overlay') as HTMLElement;
  const vaultBackdrop = document.getElementById('vault-backdrop') as HTMLElement;
  const vaultClose = document.getElementById('vault-close') as HTMLButtonElement;
  const vaultGrid = document.getElementById('vault-grid') as HTMLElement;

  const playBar = document.getElementById('play-bar') as HTMLElement;
  const btnExitPlay = document.getElementById('btn-exit-play') as HTMLButtonElement;
  const playGameName = document.getElementById('play-game-name') as HTMLElement;
  const playExtBtn = document.getElementById('play-ext-btn') as HTMLAnchorElement;

  const ledButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('.led-seg'));
  const allEqBars = [
    ...Array.from(topbarEq.querySelectorAll<HTMLElement>('.eq-bar')),
    ...Array.from(cartVu.querySelectorAll<HTMLElement>('.eq-bar')),
  ];

  // Unlock WebAudio on first user gesture
  const unlockAudioOnce = () => {
    audio.unlock();
    window.removeEventListener('pointerdown', unlockAudioOnce);
    window.removeEventListener('keydown', unlockAudioOnce);
  };
  window.addEventListener('pointerdown', unlockAudioOnce, { passive: true });
  window.addEventListener('keydown', unlockAudioOnce, { passive: true });

  // Build bottom dock cartridge tiles
  const tiles: HTMLButtonElement[] = GAMES.map((game, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'dock-tile';
    btn.setAttribute('role', 'tab');
    btn.setAttribute('aria-selected', idx === activeIndex ? 'true' : 'false');
    btn.setAttribute('aria-label', `${game.index} ${game.title} (${game.genre})`);
    btn.dataset.index = String(idx);
    btn.style.setProperty('--tile-accent', game.accent);
    btn.style.setProperty('--tile-accent-rgb', game.accentRgb);
    btn.style.setProperty('--tile-accent-2', game.accentSecondary);

    btn.innerHTML = `
      <span class="tile-frame">
        <img
          class="tile-cover"
          src="${game.cover}"
          alt="${game.title} gameplay art"
          loading="eager"
          decoding="async"
          style="object-position: ${game.artFocus ?? '50% 45%'}"
        />
        <span class="tile-scrim" aria-hidden="true"></span>
        <span class="tile-sheen" aria-hidden="true"></span>
        <span class="tile-top-row">
          <span class="tile-index">${game.index}</span>
          <span class="tile-led" aria-hidden="true"></span>
        </span>
        <span class="tile-meta">
          <span class="tile-genre">${game.genre}</span>
          <span class="tile-title">${game.title}</span>
        </span>
        <span class="tile-active-bar" aria-hidden="true"></span>
      </span>
      <span class="tile-glow" aria-hidden="true"></span>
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

    dockTrack.appendChild(btn);
    return btn;
  });

  // Build 11-game Vault cards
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
    card.addEventListener('click', () => {
      const dir = idx >= activeIndex ? 1 : -1;
      setVaultOpen(false, false);
      selectGame(idx, { playSound: true, direction: dir });
    });
    vaultGrid.appendChild(card);
    return card;
  });

  // LED quick-jump handlers
  ledButtons.forEach((ledBtn, idx) => {
    ledBtn.addEventListener('click', () => {
      if (isPlaying) return;
      if (idx !== activeIndex) {
        selectGame(idx, { playSound: true, direction: idx > activeIndex ? 1 : -1 });
      }
    });
  });

  // WebGL Textured Light-Field Stage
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

  // 3D Spring Physics Controller for Hero Cartridge Slab
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = window.matchMedia('(pointer: fine)').matches;

  const spring = {
    rx: 0,
    ry: 0,
    vrx: 0,
    vry: 0,
    targetRx: 0,
    targetRy: 0,
    kickY: 0,
    vKickY: 0,
    scale: 1,
    vScale: 0,
    holoX: 50,
    holoY: 50,
  };

  let physRafId = 0;
  let lastPhysTime = performance.now();

  function triggerCartridgeImpulse(direction: number): void {
    if (reducedMotion) return;
    spring.vKickY += direction * 185;
    spring.vScale -= 0.72;
    ensurePhysLoop();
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
    const dt = Math.min(0.04, Math.max(0.001, (now - lastPhysTime) / 1000));
    lastPhysTime = now;

    if (isPlaying) return;

    // Decay equalizer energy smoothly
    vuPulseEnergy = Math.max(0, vuPulseEnergy - dt * 2.1);
    updateEqualizer(now * 0.001);

    if (!reducedMotion) {
      const stiffness = 175;
      const damping = 16;

      // Tilt springs
      const ax = (spring.targetRx - spring.rx) * stiffness - spring.vrx * damping;
      const ay = (spring.targetRy - spring.ry) * stiffness - spring.vry * damping;
      spring.vrx += ax * dt;
      spring.vry += ay * dt;
      spring.rx += spring.vrx * dt;
      spring.ry += spring.vry * dt;

      // Cartridge swap impulse spring
      const aKick = -spring.kickY * 210 - spring.vKickY * 18;
      spring.vKickY += aKick * dt;
      spring.kickY += spring.vKickY * dt;

      const aScale = (1 - spring.scale) * 240 - spring.vScale * 19;
      spring.vScale += aScale * dt;
      spring.scale += spring.vScale * dt;

      const idleRx = Math.sin(now * 0.0011) * 1.15;
      const idleRy = Math.cos(now * 0.00085) * 1.65;
      const totalRx = spring.rx + idleRx;
      const totalRy = spring.ry + spring.kickY + idleRy;

      cartHero.style.transform = `perspective(1200px) rotateX(${totalRx.toFixed(
        2
      )}deg) rotateY(${totalRy.toFixed(2)}deg) scale(${spring.scale.toFixed(4)})`;
      cartHero.style.setProperty('--holo-x', `${spring.holoX.toFixed(1)}%`);
      cartHero.style.setProperty('--holo-y', `${spring.holoY.toFixed(1)}%`);
    }

    physRafId = window.requestAnimationFrame(tickPhysics);
  };

  function ensurePhysLoop(): void {
    if (isPlaying || physRafId) return;
    lastPhysTime = performance.now();
    physRafId = window.requestAnimationFrame(tickPhysics);
  }

  function updateCartridgeVisuals(game: GameEntry, immediate: boolean): void {
    cartSerial.textContent = `SLOT ${game.index} // ${game.cartCode}`;
    cartBottomTitle.textContent = game.title;

    // Update neighboring 3D peek cartridges
    const prevGame = GAMES[wrapIndex(activeIndex - 1)];
    const nextGame = GAMES[wrapIndex(activeIndex + 1)];
    cartPeekPrevImg.src = prevGame.cover;
    cartPeekPrevImg.alt = `${prevGame.title} cover art`;
    cartPeekPrevIdx.textContent = prevGame.index;
    cartPeekPrev.style.setProperty('--peek-accent', prevGame.accent);

    cartPeekNextImg.src = nextGame.cover;
    cartPeekNextImg.alt = `${nextGame.title} cover art`;
    cartPeekNextIdx.textContent = nextGame.index;
    cartPeekNext.style.setProperty('--peek-accent', nextGame.accent);

    if (immediate) {
      cartArtImgs[0].src = game.cover;
      cartArtImgs[0].alt = `${game.title} gameplay screenshot`;
      cartArtSlots[0].classList.add('is-active');
      cartArtSlots[1].classList.remove('is-active');
      activeScreenSlot = 0;
      return;
    }

    const nextSlot = activeScreenSlot === 0 ? 1 : 0;
    const prevSlot = activeScreenSlot;
    cartArtImgs[nextSlot].src = game.cover;
    cartArtImgs[nextSlot].alt = `${game.title} gameplay screenshot`;

    cartArtSlots[nextSlot].classList.remove('is-active');
    void cartArtSlots[nextSlot].offsetWidth;
    cartArtSlots[nextSlot].classList.add('is-active');
    cartArtSlots[prevSlot].classList.remove('is-active');
    activeScreenSlot = nextSlot;

    cartSweep.classList.remove('is-sweeping');
    void cartSweep.offsetWidth;
    cartSweep.classList.add('is-sweeping');
  }

  function applyTheme(game: GameEntry, direction: number, triggerSweep: boolean): void {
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
      triggerSweep
    );
  }

  function updateHero(game: GameEntry, animate: boolean): void {
    counterCurrent.textContent = game.index;
    topbarCartCode.textContent = game.cartCode;
    heroGenreText.textContent = game.genre;
    heroCartCode.textContent = game.cartCode;
    heroKicker.textContent = game.kicker;
    specMode.textContent = game.modeTag;

    heroTitle.classList.toggle('is-long-title', game.title.length >= 21);
    heroTitle.innerHTML = '';
    heroTitle.appendChild(renderAnimatedTitle(game.title));
    heroTagline.textContent = game.tagline;

    btnFullscreen.href = game.liveUrl;
    btnSource.href = game.repoUrl;
    playGameName.textContent = game.title;
    playExtBtn.href = game.liveUrl;

    ledButtons.forEach((btn, idx) => {
      btn.classList.toggle('is-active', idx === activeIndex);
      btn.classList.toggle('is-passed', idx < activeIndex);
    });

    vaultCards.forEach((card, idx) => {
      card.classList.toggle('is-active', idx === activeIndex);
    });

    if (animate) {
      heroContent.classList.remove('is-entering');
      void heroContent.offsetWidth;
      heroContent.classList.add('is-entering');
    } else {
      heroContent.classList.add('is-entering');
    }
  }

  function syncDock(scrollBehavior: ScrollBehavior): void {
    tiles.forEach((tile, idx) => {
      const selected = idx === activeIndex;
      tile.classList.toggle('is-active', selected);
      tile.setAttribute('aria-selected', selected ? 'true' : 'false');
    });

    const activeTile = tiles[activeIndex];
    if (activeTile) {
      const targetLeft =
        activeTile.offsetLeft - (dockTrack.clientWidth - activeTile.offsetWidth) / 2;
      dockTrack.scrollTo({
        left: Math.max(0, targetLeft),
        behavior: scrollBehavior,
      });
    }
  }

  function selectGame(
    index: number,
    options: {
      playSound?: boolean;
      immediate?: boolean;
      updateHash?: boolean;
      direction?: number;
    } = {}
  ): void {
    const wrapped = wrapIndex(index);
    const changed = wrapped !== activeIndex;
    const dir = options.direction ?? (wrapped >= activeIndex ? 1 : -1);
    activeIndex = wrapped;
    const game = GAMES[activeIndex];

    if (options.playSound && changed) {
      audio.playNavigate(dir, activeIndex);
    }

    if (!options.immediate && changed) {
      triggerCartridgeImpulse(dir);
    }

    applyTheme(game, dir, !options.immediate && changed);
    updateCartridgeVisuals(game, Boolean(options.immediate));
    updateHero(game, !options.immediate);
    syncDock(options.immediate ? 'auto' : 'smooth');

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

  function toggleSound(): void {
    const enabled = audio.toggle();
    soundToggle.setAttribute('aria-pressed', enabled ? 'true' : 'false');
    soundIcon.innerHTML = enabled ? iconSoundOn() : iconSoundOff();
    soundLabel.textContent = enabled ? 'SFX ON' : 'SFX OFF';
    updateEqualizer(performance.now() * 0.001);
  }

  // Pointer reactivity for WebGL light-field and 3D Cartridge tilt
  if (!reducedMotion && finePointer) {
    window.addEventListener(
      'pointermove',
      (e) => {
        if (isPlaying || isVaultOpen) return;
        const normX = e.clientX / Math.max(1, window.innerWidth);
        const normY = 1 - e.clientY / Math.max(1, window.innerHeight);
        ambient.setPointer(normX, normY);

        const nx = (normX - 0.5) * 2;
        const ny = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 2;
        spring.targetRy = nx * 8.5;
        spring.targetRx = -ny * 6.5;
        spring.holoX = normX * 100;
        spring.holoY = (1 - normY) * 100;
      },
      { passive: true }
    );

    window.addEventListener('pointerleave', () => {
      spring.targetRx = 0;
      spring.targetRy = 0;
      spring.holoX = 50;
      spring.holoY = 50;
    });
  }

  // Event bindings
  brandHome.addEventListener('click', (e) => {
    e.preventDefault();
    if (isPlaying) exitPlayMode();
    if (isVaultOpen) setVaultOpen(false, false);
    selectGame(0, { playSound: true, direction: -1 });
  });

  soundToggle.addEventListener('click', () => toggleSound());
  vaultTrigger.addEventListener('click', () => setVaultOpen(!isVaultOpen));
  vaultClose.addEventListener('click', () => setVaultOpen(false));
  vaultBackdrop.addEventListener('click', () => setVaultOpen(false));

  btnPlay.addEventListener('click', () => enterPlayMode());
  btnExitPlay.addEventListener('click', () => exitPlayMode());

  cartHero.addEventListener('click', () => {
    if (!isPlaying && !isVaultOpen) enterPlayMode();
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

  const stepPrev = () => {
    if (isPlaying || isVaultOpen) return;
    selectGame(activeIndex - 1, { playSound: true, direction: -1 });
  };
  const stepNext = () => {
    if (isPlaying || isVaultOpen) return;
    selectGame(activeIndex + 1, { playSound: true, direction: 1 });
  };

  dockPrev.addEventListener('click', stepPrev);
  dockNext.addEventListener('click', stepNext);
  cartPeekPrev.addEventListener('click', stepPrev);
  cartPeekNext.addEventListener('click', stepNext);
  mobilePrev.addEventListener('click', stepPrev);
  mobileNext.addEventListener('click', stepNext);

  // Full keyboard navigation (Arrows, WASD, 1-9, 0, Enter, Esc, Home/End, M, G)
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
      e.key === 'ArrowRight' ||
      e.key === 'd' ||
      e.key === 'D' ||
      e.key === 'ArrowDown' ||
      e.key === 's' ||
      e.key === 'S'
    ) {
      e.preventDefault();
      selectGame(activeIndex + 1, { playSound: true, direction: 1 });
    } else if (
      e.key === 'ArrowLeft' ||
      e.key === 'a' ||
      e.key === 'A' ||
      e.key === 'ArrowUp' ||
      e.key === 'w' ||
      e.key === 'W'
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

  // Wheel browse on desktop when not playing or inside vault
  window.addEventListener(
    'wheel',
    (e) => {
      if (isPlaying || isVaultOpen) return;
      const target = e.target as HTMLElement | null;
      if (target && target.closest('.dock-track')) return;

      const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      if (Math.abs(delta) < 18) return;

      const now = performance.now();
      if (now - lastWheelAt < 200) return;
      lastWheelAt = now;

      const dir = delta > 0 ? 1 : -1;
      selectGame(activeIndex + dir, { playSound: true, direction: dir });
    },
    { passive: true }
  );

  // Touch swipe across the entire center stage (OLED cartridge + command area)
  let touchStartX = 0;
  let touchStartY = 0;
  const hudStage = document.getElementById('hud-stage') as HTMLElement;
  hudStage.addEventListener(
    'touchstart',
    (e) => {
      if (isPlaying || isVaultOpen || e.touches.length !== 1) return;
      touchStartX = e.touches[0].clientX;
      touchStartY = e.touches[0].clientY;
    },
    { passive: true }
  );
  hudStage.addEventListener(
    'touchend',
    (e) => {
      if (isPlaying || isVaultOpen || e.changedTouches.length !== 1) return;
      const dx = e.changedTouches[0].clientX - touchStartX;
      const dy = e.changedTouches[0].clientY - touchStartY;
      if (Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy) * 1.25) {
        const dir = dx < 0 ? 1 : -1;
        selectGame(activeIndex + dir, { playSound: true, direction: dir });
      }
    },
    { passive: true }
  );

  // Hash navigation
  window.addEventListener('hashchange', () => {
    const idx = getInitialIndex();
    if (idx !== activeIndex) {
      if (isPlaying) exitPlayMode();
      if (isVaultOpen) setVaultOpen(false, false);
      selectGame(idx, { playSound: false, updateHash: false });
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
