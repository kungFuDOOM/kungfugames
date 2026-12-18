import './styles.css';
import { GAMES, GITHUB_ORG_URL, type GameEntry } from './data/games';
import { renderTileArtwork } from './artwork/emblems';
import {
  iconBrandMark,
  iconChevronLeft,
  iconChevronRight,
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

function mountApp(): void {
  const root = document.getElementById('app');
  if (!root) return;

  const totalCount = String(GAMES.length).padStart(2, '0');
  let activeIndex = getInitialIndex();
  let isPlaying = false;
  let lastWheelAt = 0;

  const audio = new ConsoleAudio();

  root.innerHTML = `
    <div class="console-shell" id="console-shell">
      <div class="stage-layer" id="stage-layer">
        <div class="stage-frames" id="stage-frames"></div>
        <div class="stage-loader" id="stage-loader" aria-hidden="true">
          <div class="loader-shimmer"></div>
          <div class="loader-center">
            <div class="loader-ring"></div>
            <div class="loader-meta">
              <span class="loader-kicker">LOADING LIVE STAGE</span>
              <span class="loader-title" id="loader-title"></span>
            </div>
          </div>
        </div>
        <div class="stage-vignette" aria-hidden="true"></div>
        <div class="stage-grain" aria-hidden="true"></div>
        <div class="ambient-fallback" id="ambient-fallback" aria-hidden="true"></div>
        <canvas class="ambient-canvas" id="ambient-canvas" aria-hidden="true"></canvas>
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

          <div class="topbar-actions">
            <div class="gamepad-badge" id="gamepad-badge" hidden aria-live="polite">
              ${iconGamepad()}
              <span>CONTROLLER</span>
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
                audio.isEnabled() ? 'SOUND ON' : 'SOUND OFF'
              }</span>
            </button>
          </div>
        </header>

        <main class="hud-hero" id="hud-hero">
          <div class="hero-content" id="hero-content">
            <div class="hero-eyebrow">
              <div class="hero-counter" aria-label="Selected game number">
                <span class="counter-current" id="counter-current">01</span>
                <span class="counter-sep">/</span>
                <span class="counter-total">${totalCount}</span>
              </div>
              <div class="hero-rail" aria-hidden="true">
                <span class="hero-rail-fill" id="hero-rail-fill"></span>
              </div>
              <span class="genre-chip" id="hero-genre">
                <span class="genre-dot" aria-hidden="true"></span>
                <span id="hero-genre-text"></span>
              </span>
            </div>

            <h1 class="hero-title" id="hero-title"></h1>
            <p class="hero-tagline" id="hero-tagline"></p>

            <div class="hero-actions">
              <button type="button" class="btn-play" id="btn-play">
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
                <span>OPEN FULLSCREEN</span>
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
                <kbd>&larr;</kbd><kbd>&rarr;</kbd>
                <span>Browse</span>
              </span>
              <span class="hint-item">
                <kbd>Enter</kbd>
                <span>Play</span>
              </span>
              <span class="hint-item">
                <span class="hint-pill-tag">MENU</span>
                <span>or</span>
                <kbd>Esc</kbd>
                <span>Exit</span>
              </span>
            </div>
          </div>
        </main>

        <nav class="dock-section" aria-label="Game library">
          <button
            type="button"
            class="dock-arrow dock-arrow-prev"
            id="dock-prev"
            aria-label="Previous game"
          >
            ${iconChevronLeft()}
          </button>

          <div class="dock-viewport" id="dock-viewport">
            <div class="dock-track" id="dock-track" role="listbox" aria-label="Select a game">
              ${GAMES.map(
                (game, idx) => `
                  <button
                    type="button"
                    class="dock-tile"
                    role="option"
                    aria-selected="${idx === activeIndex ? 'true' : 'false'}"
                    aria-label="${game.index} ${game.title}, ${game.genre}"
                    data-index="${idx}"
                    style="--tile-accent: ${game.accent}; --tile-accent-rgb: ${game.accentRgb};"
                  >
                    <span class="tile-inner">
                      <span class="tile-art">${renderTileArtwork(game)}</span>
                      <span class="tile-glare" aria-hidden="true"></span>
                      <span class="tile-scrim" aria-hidden="true"></span>
                      <span class="tile-index">${game.index}</span>
                      <span class="tile-meta">
                        <span class="tile-title">${game.title}</span>
                      </span>
                      <span class="tile-bar" aria-hidden="true"></span>
                    </span>
                  </button>
                `
              ).join('')}
            </div>
          </div>

          <button
            type="button"
            class="dock-arrow dock-arrow-next"
            id="dock-next"
            aria-label="Next game"
          >
            ${iconChevronRight()}
          </button>
        </nav>
      </div>

      <button
        type="button"
        class="play-menu-pill"
        id="play-menu-pill"
        title="Return to console menu (or press Esc)"
        aria-label="Return to KungFuGames console menu"
        tabindex="-1"
      >
        <span class="pill-icon">${iconMenu()}</span>
        <span class="pill-label">MENU</span>
      </button>

      <div class="sr-only" id="sr-announcer" aria-live="polite" aria-atomic="true"></div>
    </div>
  `;

  const shell = document.getElementById('console-shell') as HTMLElement;
  const stageFrames = document.getElementById('stage-frames') as HTMLElement;
  const stageLoader = document.getElementById('stage-loader') as HTMLElement;
  const loaderTitle = document.getElementById('loader-title') as HTMLElement;
  const ambientFallback = document.getElementById('ambient-fallback') as HTMLElement;
  const ambientCanvas = document.getElementById('ambient-canvas') as HTMLCanvasElement;
  const brandHome = document.getElementById('brand-home') as HTMLAnchorElement;
  const gamepadBadge = document.getElementById('gamepad-badge') as HTMLElement;
  const soundToggle = document.getElementById('sound-toggle') as HTMLButtonElement;
  const soundIcon = document.getElementById('sound-icon') as HTMLElement;
  const soundLabel = document.getElementById('sound-label') as HTMLElement;
  const hudHero = document.getElementById('hud-hero') as HTMLElement;
  const heroContent = document.getElementById('hero-content') as HTMLElement;
  const counterCurrent = document.getElementById('counter-current') as HTMLElement;
  const heroRailFill = document.getElementById('hero-rail-fill') as HTMLElement;
  const heroGenreText = document.getElementById('hero-genre-text') as HTMLElement;
  const heroTitle = document.getElementById('hero-title') as HTMLElement;
  const heroTagline = document.getElementById('hero-tagline') as HTMLElement;
  const btnPlay = document.getElementById('btn-play') as HTMLButtonElement;
  const btnFullscreen = document.getElementById('btn-fullscreen') as HTMLAnchorElement;
  const btnSource = document.getElementById('btn-source') as HTMLAnchorElement;
  const dockViewport = document.getElementById('dock-viewport') as HTMLElement;
  const dockPrev = document.getElementById('dock-prev') as HTMLButtonElement;
  const dockNext = document.getElementById('dock-next') as HTMLButtonElement;
  const playMenuPill = document.getElementById('play-menu-pill') as HTMLButtonElement;
  const srAnnouncer = document.getElementById('sr-announcer') as HTMLElement;

  const tiles = Array.from(dockViewport.querySelectorAll<HTMLButtonElement>('.dock-tile'));

  const shader: AmbientShaderController = createAmbientShader(
    ambientCanvas,
    ambientFallback,
    GAMES[activeIndex].accentVec3
  );

  const stage = new LiveStageManager(stageFrames, {
    onLoadingChange(loading, game) {
      shell.classList.toggle('is-loading', loading);
      stageLoader.classList.toggle('is-visible', loading);
      loaderTitle.textContent = game.title;
    },
  });

  function centerTile(index: number, smooth = true): void {
    const tile = tiles[index];
    if (!tile) return;
    const viewportRect = dockViewport.getBoundingClientRect();
    const tileRect = tile.getBoundingClientRect();
    const targetScroll =
      dockViewport.scrollLeft +
      (tileRect.left - viewportRect.left) -
      viewportRect.width / 2 +
      tileRect.width / 2;

    dockViewport.scrollTo({
      left: Math.max(0, targetScroll),
      behavior: smooth ? 'smooth' : 'auto',
    });
  }

  function applyTheme(game: GameEntry): void {
    shell.style.setProperty('--accent', game.accent);
    shell.style.setProperty('--accent-rgb', game.accentRgb);
    shell.style.setProperty('--accent-ink', game.accentInk);
    document.documentElement.style.setProperty('--accent', game.accent);
    document.documentElement.style.setProperty('--accent-rgb', game.accentRgb);
  }

  function renderHero(game: GameEntry, index: number, animate: boolean): void {
    counterCurrent.textContent = game.index;
    heroRailFill.style.transform = `scaleX(${(index + 1) / GAMES.length})`;
    heroGenreText.textContent = game.genre;
    heroTagline.textContent = game.tagline;
    btnFullscreen.href = game.liveUrl;
    btnFullscreen.setAttribute('aria-label', `Open ${game.title} fullscreen in a new tab`);
    btnSource.href = game.repoUrl;
    btnSource.setAttribute('aria-label', `View ${game.title} source on GitHub`);

    heroTitle.replaceChildren(renderAnimatedTitle(game.title));
    heroTitle.classList.toggle('is-long-title', game.title.length >= 20);

    if (animate) {
      heroContent.classList.remove('is-switching');
      void heroContent.offsetWidth;
      heroContent.classList.add('is-switching');
    } else {
      heroContent.classList.add('is-switching');
    }
  }

  function selectGame(
    nextIndex: number,
    options: {
      immediate?: boolean;
      silent?: boolean;
      direction?: number;
      smoothScroll?: boolean;
    } = {}
  ): void {
    const wrapped = ((nextIndex % GAMES.length) + GAMES.length) % GAMES.length;
    const prevIndex = activeIndex;
    const isInitial = options.immediate === true;

    if (!isInitial && wrapped === prevIndex) {
      centerTile(wrapped, true);
      return;
    }

    const dir =
      options.direction !== undefined
        ? options.direction
        : wrapped > prevIndex
          ? 1
          : -1;

    activeIndex = wrapped;
    const game = GAMES[activeIndex];

    applyTheme(game);
    renderHero(game, activeIndex, !isInitial);

    tiles.forEach((tile, idx) => {
      const active = idx === activeIndex;
      tile.classList.toggle('is-active', active);
      tile.setAttribute('aria-selected', active ? 'true' : 'false');
    });

    centerTile(activeIndex, options.smoothScroll ?? !isInitial);
    shader.setAccent(game.accentVec3, dir, !isInitial);
    stage.loadGame(game, isInitial);

    if (!isInitial && !options.silent) {
      audio.playNavigate(dir);
    }

    srAnnouncer.textContent = `${game.index} of ${totalCount}: ${game.title}, ${game.genre}`;

    if (window.location.hash !== `#${game.id}`) {
      try {
        window.history.replaceState(null, '', `#${game.id}`);
      } catch {
        // Ignore history restriction on file:// origins
      }
    }
  }

  function enterPlayMode(): void {
    if (isPlaying) return;
    isPlaying = true;
    audio.unlock();
    audio.playLaunch();
    shell.classList.add('is-playing');
    playMenuPill.tabIndex = 0;
    shader.setPlayMode(true);
    stage.setInteractive(true);
    srAnnouncer.textContent = `Playing ${GAMES[activeIndex].title}. Activate the Menu button or press Escape to return.`;
  }

  function exitPlayMode(): void {
    if (!isPlaying) return;
    isPlaying = false;
    audio.playReturn();
    shell.classList.remove('is-playing');
    playMenuPill.tabIndex = -1;
    stage.setInteractive(false);
    shader.setPlayMode(false);
    btnPlay.focus({ preventScroll: true });
    srAnnouncer.textContent = `Returned to KungFuGames console menu. ${GAMES[activeIndex].title} selected.`;
  }

  // Unlock Web Audio on first user interaction anywhere
  const unlockOnce = () => {
    audio.unlock();
    window.removeEventListener('pointerdown', unlockOnce);
    window.removeEventListener('keydown', unlockOnce);
  };
  window.addEventListener('pointerdown', unlockOnce, { passive: true });
  window.addEventListener('keydown', unlockOnce);

  // Subtle ambient shader pointer parallax
  window.addEventListener(
    'pointermove',
    (e) => {
      if (isPlaying) return;
      shader.setPointer(
        e.clientX / Math.max(window.innerWidth, 1),
        e.clientY / Math.max(window.innerHeight, 1)
      );
    },
    { passive: true }
  );

  // Brand home link selects first game without scrolling
  brandHome.addEventListener('click', (e) => {
    e.preventDefault();
    audio.unlock();
    if (isPlaying) exitPlayMode();
    selectGame(0, { direction: -1 });
  });

  // Sound toggle
  soundToggle.addEventListener('click', () => {
    const enabled = audio.toggle();
    soundToggle.setAttribute('aria-pressed', enabled ? 'true' : 'false');
    soundIcon.innerHTML = enabled ? iconSoundOn() : iconSoundOff();
    soundLabel.textContent = enabled ? 'SOUND ON' : 'SOUND OFF';
  });

  // Primary Play and Menu return
  btnPlay.addEventListener('click', enterPlayMode);
  playMenuPill.addEventListener('click', exitPlayMode);

  // Dock chevron controls
  dockPrev.addEventListener('click', () => {
    audio.unlock();
    selectGame(activeIndex - 1, { direction: -1 });
  });
  dockNext.addEventListener('click', () => {
    audio.unlock();
    selectGame(activeIndex + 1, { direction: 1 });
  });

  // Dock tiles: click + 3D perspective tilt + glare tracking
  const canHoverTilt = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  tiles.forEach((tile, idx) => {
    const inner = tile.querySelector<HTMLElement>('.tile-inner');

    tile.addEventListener('click', () => {
      audio.unlock();
      const dir = idx >= activeIndex ? 1 : -1;
      selectGame(idx, { direction: dir });
    });

    if (canHoverTilt && inner) {
      tile.addEventListener('pointerenter', () => {
        if (!isPlaying && idx !== activeIndex) {
          audio.playHover();
        }
      });

      tile.addEventListener('pointermove', (e) => {
        const rect = tile.getBoundingClientRect();
        const px = (e.clientX - rect.left) / Math.max(rect.width, 1);
        const py = (e.clientY - rect.top) / Math.max(rect.height, 1);
        const tiltY = (px - 0.5) * 16;
        const tiltX = (0.5 - py) * 14;
        inner.style.setProperty('--tilt-x', `${tiltX.toFixed(2)}deg`);
        inner.style.setProperty('--tilt-y', `${tiltY.toFixed(2)}deg`);
        inner.style.setProperty('--mx', `${(px * 100).toFixed(1)}%`);
        inner.style.setProperty('--my', `${(py * 100).toFixed(1)}%`);
      });

      tile.addEventListener('pointerleave', () => {
        inner.style.setProperty('--tilt-x', '0deg');
        inner.style.setProperty('--tilt-y', '0deg');
      });
    }
  });

  // Debounced mouse wheel navigation over the dock
  dockViewport.addEventListener(
    'wheel',
    (e) => {
      if (isPlaying) return;
      const dominant = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
      if (Math.abs(dominant) < 6) return;
      e.preventDefault();

      const now = performance.now();
      if (now - lastWheelAt < 170) return;
      lastWheelAt = now;

      audio.unlock();
      const dir = dominant > 0 ? 1 : -1;
      selectGame(activeIndex + dir, { direction: dir });
    },
    { passive: false }
  );

  // Touch swipe left/right on the hero stage switches games smoothly on mobile
  let touchStartX = 0;
  let touchStartY = 0;
  let trackingSwipe = false;

  hudHero.addEventListener(
    'touchstart',
    (e) => {
      if (isPlaying || e.touches.length !== 1) return;
      touchStartX = e.touches[0].clientX;
      touchStartY = e.touches[0].clientY;
      trackingSwipe = true;
    },
    { passive: true }
  );

  hudHero.addEventListener(
    'touchend',
    (e) => {
      if (!trackingSwipe || isPlaying) return;
      trackingSwipe = false;
      const touch = e.changedTouches[0];
      if (!touch) return;
      const dx = touch.clientX - touchStartX;
      const dy = touch.clientY - touchStartY;
      if (Math.abs(dx) > 46 && Math.abs(dx) > Math.abs(dy) * 1.25) {
        audio.unlock();
        const dir = dx < 0 ? 1 : -1;
        selectGame(activeIndex + dir, { direction: dir });
      }
    },
    { passive: true }
  );

  // Keyboard navigation
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && isPlaying) {
      e.preventDefault();
      exitPlayMode();
      return;
    }

    if (isPlaying) return;

    if (e.key === 'ArrowRight') {
      e.preventDefault();
      audio.unlock();
      selectGame(activeIndex + 1, { direction: 1 });
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      audio.unlock();
      selectGame(activeIndex - 1, { direction: -1 });
    } else if (e.key === 'Home') {
      e.preventDefault();
      audio.unlock();
      selectGame(0, { direction: -1 });
    } else if (e.key === 'End') {
      e.preventDefault();
      audio.unlock();
      selectGame(GAMES.length - 1, { direction: 1 });
    } else if (e.key === 'Enter') {
      const target = e.target as HTMLElement | null;
      const isInteractiveChild =
        target &&
        (target.tagName === 'A' ||
          target === soundToggle ||
          target === dockPrev ||
          target === dockNext ||
          target.classList.contains('dock-tile'));
      if (!isInteractiveChild) {
        e.preventDefault();
        enterPlayMode();
      }
    }
  });

  // Gamepad API support
  new GamepadController({
    onNavigate(delta) {
      if (isPlaying) return;
      audio.unlock();
      selectGame(activeIndex + delta, { direction: delta });
    },
    onPlay() {
      if (!isPlaying) {
        enterPlayMode();
      }
    },
    onReturn() {
      if (isPlaying) {
        exitPlayMode();
      }
    },
    onConnectionChange(connected) {
      gamepadBadge.hidden = !connected;
    },
  });

  // Re-center active tile on viewport resize
  window.addEventListener(
    'resize',
    () => {
      centerTile(activeIndex, false);
    },
    { passive: true }
  );

  // Initialize first selected game
  selectGame(activeIndex, { immediate: true, silent: true, smoothScroll: false });
}

mountApp();
