import './styles.css';
import { GAMES, GITHUB_ORG_URL, type GameEntry } from './data/games';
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
  let activeArtSlot = 0;

  const audio = new ConsoleAudio();

  root.innerHTML = `
    <div class="console-shell" id="console-shell">
      <div class="stage-layer" id="stage-layer">
        <div class="stage-backdrop" id="stage-backdrop" aria-hidden="true">
          <div class="backdrop-slot is-active" id="backdrop-slot-0">
            <img class="backdrop-img" id="backdrop-img-0" alt="" decoding="async" />
          </div>
          <div class="backdrop-slot" id="backdrop-slot-1">
            <img class="backdrop-img" id="backdrop-img-1" alt="" decoding="async" />
          </div>
          <div class="stage-aura" aria-hidden="true"></div>
          <div class="stage-sweep" id="stage-sweep" aria-hidden="true"></div>
        </div>

        <div class="stage-frames" id="stage-frames"></div>

        <div class="stage-loader" id="stage-loader" aria-hidden="true">
          <div class="loader-shimmer"></div>
          <div class="loader-center">
            <div class="loader-ring"></div>
            <div class="loader-meta">
              <span class="loader-kicker">LAUNCHING LIVE STAGE</span>
              <span class="loader-title" id="loader-title"></span>
            </div>
          </div>
        </div>

        <div class="stage-vignette" aria-hidden="true"></div>
        <div class="stage-scanlines" aria-hidden="true"></div>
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
            <div class="library-pill" aria-label="${GAMES.length} playable games">
              <span class="library-dot" aria-hidden="true"></span>
              <span>${GAMES.length} PLAYABLE</span>
            </div>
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
              <span class="kicker-chip" id="hero-kicker"></span>
            </div>

            <h1 class="hero-title" id="hero-title"></h1>
            <p class="hero-tagline" id="hero-tagline"></p>

            <div class="hero-actions">
              <button type="button" class="btn-play" id="btn-play">
                <span class="btn-play-glow" aria-hidden="true"></span>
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

  const shell = document.getElementById('console-shell') as HTMLElement;
  const stageFrames = document.getElementById('stage-frames') as HTMLElement;
  const stageBackdrop = document.getElementById('stage-backdrop') as HTMLElement;
  const stageSweep = document.getElementById('stage-sweep') as HTMLElement;
  const backdropSlots = [
    document.getElementById('backdrop-slot-0') as HTMLElement,
    document.getElementById('backdrop-slot-1') as HTMLElement,
  ];
  const backdropImgs = [
    document.getElementById('backdrop-img-0') as HTMLImageElement,
    document.getElementById('backdrop-img-1') as HTMLImageElement,
  ];
  const stageLoader = document.getElementById('stage-loader') as HTMLElement;
  const loaderTitle = document.getElementById('loader-title') as HTMLElement;
  const ambientCanvas = document.getElementById('ambient-canvas') as HTMLCanvasElement;
  const ambientFallback = document.getElementById('ambient-fallback') as HTMLElement;

  const brandHome = document.getElementById('brand-home') as HTMLAnchorElement;
  const soundToggle = document.getElementById('sound-toggle') as HTMLButtonElement;
  const soundIcon = document.getElementById('sound-icon') as HTMLElement;
  const soundLabel = document.getElementById('sound-label') as HTMLElement;
  const gamepadBadge = document.getElementById('gamepad-badge') as HTMLElement;

  const heroContent = document.getElementById('hero-content') as HTMLElement;
  const counterCurrent = document.getElementById('counter-current') as HTMLElement;
  const heroRailFill = document.getElementById('hero-rail-fill') as HTMLElement;
  const heroGenreText = document.getElementById('hero-genre-text') as HTMLElement;
  const heroKicker = document.getElementById('hero-kicker') as HTMLElement;
  const heroTitle = document.getElementById('hero-title') as HTMLElement;
  const heroTagline = document.getElementById('hero-tagline') as HTMLElement;

  const btnPlay = document.getElementById('btn-play') as HTMLButtonElement;
  const btnFullscreen = document.getElementById('btn-fullscreen') as HTMLAnchorElement;
  const btnSource = document.getElementById('btn-source') as HTMLAnchorElement;

  const dockTrack = document.getElementById('dock-track') as HTMLElement;
  const dockPrev = document.getElementById('dock-prev') as HTMLButtonElement;
  const dockNext = document.getElementById('dock-next') as HTMLButtonElement;

  const playBar = document.getElementById('play-bar') as HTMLElement;
  const btnExitPlay = document.getElementById('btn-exit-play') as HTMLButtonElement;
  const playGameName = document.getElementById('play-game-name') as HTMLElement;
  const playExtBtn = document.getElementById('play-ext-btn') as HTMLAnchorElement;

  // Unlock WebAudio on first user gesture
  const unlockAudioOnce = () => {
    audio.unlock();
    window.removeEventListener('pointerdown', unlockAudioOnce);
    window.removeEventListener('keydown', unlockAudioOnce);
  };
  window.addEventListener('pointerdown', unlockAudioOnce, { passive: true });
  window.addEventListener('keydown', unlockAudioOnce, { passive: true });

  // Build real cover-art dock tiles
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
        <span class="tile-index">${game.index}</span>
        <span class="tile-meta">
          <span class="tile-genre">${game.genre}</span>
          <span class="tile-title">${game.title}</span>
        </span>
        <span class="tile-active-bar" aria-hidden="true"></span>
      </span>
      <span class="tile-glow" aria-hidden="true"></span>
    `;

    btn.addEventListener('mouseenter', () => {
      if (!isPlaying && idx !== activeIndex) {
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

  // Ambient WebGL aurora + sweep shader
  const ambient: AmbientShaderController = createAmbientShader(
    ambientCanvas,
    ambientFallback,
    GAMES[activeIndex].accentVec3
  );

  // Live iframe stage (mounted on demand when pressing PLAY RIGHT HERE)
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

  function updateBackdropArt(game: GameEntry, immediate: boolean): void {
    const pos = game.artFocus ?? '50% 45%';

    if (immediate) {
      backdropImgs[0].src = game.cover;
      backdropImgs[0].style.objectPosition = pos;
      backdropSlots[0].classList.add('is-active');
      backdropSlots[1].classList.remove('is-active');
      activeArtSlot = 0;
      return;
    }

    const nextSlot = activeArtSlot === 0 ? 1 : 0;
    const prevSlot = activeArtSlot;
    const nextImg = backdropImgs[nextSlot];

    nextImg.src = game.cover;
    nextImg.style.objectPosition = pos;

    backdropSlots[nextSlot].classList.remove('is-active');
    void backdropSlots[nextSlot].offsetWidth;
    backdropSlots[nextSlot].classList.add('is-active');
    backdropSlots[prevSlot].classList.remove('is-active');
    activeArtSlot = nextSlot;

    stageSweep.classList.remove('is-sweeping');
    void stageSweep.offsetWidth;
    stageSweep.classList.add('is-sweeping');
  }

  function applyTheme(game: GameEntry, direction: number, triggerSweep: boolean): void {
    const docStyle = document.documentElement.style;
    docStyle.setProperty('--accent', game.accent);
    docStyle.setProperty('--accent-rgb', game.accentRgb);
    docStyle.setProperty('--accent-2', game.accentSecondary);
    docStyle.setProperty('--accent-2-rgb', game.accentSecondaryRgb);
    docStyle.setProperty('--accent-ink', game.accentInk);
    ambient.setAccent(game.accentVec3, direction, triggerSweep);
  }

  function updateHero(game: GameEntry, animate: boolean): void {
    counterCurrent.textContent = game.index;
    const progressPct = ((activeIndex + 1) / GAMES.length) * 100;
    heroRailFill.style.width = `${progressPct}%`;
    heroGenreText.textContent = game.genre;
    heroKicker.textContent = game.kicker;

    heroTitle.innerHTML = '';
    heroTitle.appendChild(renderAnimatedTitle(game.title));
    heroTagline.textContent = game.tagline;

    btnFullscreen.href = game.liveUrl;
    btnSource.href = game.repoUrl;
    playGameName.textContent = game.title;
    playExtBtn.href = game.liveUrl;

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
    const wrapped = ((index % GAMES.length) + GAMES.length) % GAMES.length;
    const changed = wrapped !== activeIndex;
    const dir = options.direction ?? (wrapped >= activeIndex ? 1 : -1);
    activeIndex = wrapped;
    const game = GAMES[activeIndex];

    if (options.playSound && changed) {
      audio.playNavigate(dir);
    }

    applyTheme(game, dir, !options.immediate && changed);
    updateBackdropArt(game, Boolean(options.immediate));
    updateHero(game, !options.immediate);
    syncDock(options.immediate ? 'auto' : 'smooth');

    if (options.updateHash !== false) {
      const nextHash = `#${game.id}`;
      if (window.location.hash !== nextHash) {
        window.history.replaceState(null, '', nextHash);
      }
    }
  }

  function enterPlayMode(): void {
    if (isPlaying) return;
    isPlaying = true;
    const game = GAMES[activeIndex];
    audio.playLaunch();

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
  }

  // Subtle pointer parallax + WebGL pointer reactive bloom on desktop
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!reducedMotion && window.matchMedia('(pointer: fine)').matches) {
    let targetX = 0;
    let targetY = 0;
    let curX = 0;
    let curY = 0;
    let rafId = 0;

    const tickParallax = () => {
      curX += (targetX - curX) * 0.08;
      curY += (targetY - curY) * 0.08;
      stageBackdrop.style.setProperty('--px', `${curX.toFixed(2)}px`);
      stageBackdrop.style.setProperty('--py', `${curY.toFixed(2)}px`);
      if (Math.abs(targetX - curX) > 0.05 || Math.abs(targetY - curY) > 0.05) {
        rafId = window.requestAnimationFrame(tickParallax);
      } else {
        rafId = 0;
      }
    };

    window.addEventListener(
      'pointermove',
      (e) => {
        if (isPlaying) return;
        const normX = e.clientX / window.innerWidth;
        const normY = 1 - e.clientY / window.innerHeight;
        ambient.setPointer(normX, normY);

        const nx = (normX - 0.5) * 2;
        const ny = (e.clientY / window.innerHeight - 0.5) * 2;
        targetX = -nx * 12;
        targetY = -ny * 8;
        if (!rafId) {
          rafId = window.requestAnimationFrame(tickParallax);
        }
      },
      { passive: true }
    );
  }

  // Event bindings
  brandHome.addEventListener('click', (e) => {
    e.preventDefault();
    if (isPlaying) {
      exitPlayMode();
    }
    selectGame(0, { playSound: true, direction: -1 });
  });

  soundToggle.addEventListener('click', () => {
    const enabled = audio.toggle();
    soundToggle.setAttribute('aria-pressed', enabled ? 'true' : 'false');
    soundIcon.innerHTML = enabled ? iconSoundOn() : iconSoundOff();
    soundLabel.textContent = enabled ? 'SOUND ON' : 'SOUND OFF';
  });

  btnPlay.addEventListener('click', () => enterPlayMode());
  btnExitPlay.addEventListener('click', () => exitPlayMode());

  dockPrev.addEventListener('click', () => {
    if (isPlaying) return;
    selectGame(activeIndex - 1, { playSound: true, direction: -1 });
  });

  dockNext.addEventListener('click', () => {
    if (isPlaying) return;
    selectGame(activeIndex + 1, { playSound: true, direction: 1 });
  });

  // Keyboard navigation
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (isPlaying) {
        e.preventDefault();
        exitPlayMode();
      }
      return;
    }

    if (isPlaying) return;

    const target = e.target as HTMLElement | null;
    const isTyping =
      target &&
      (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);
    if (isTyping) return;

    if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
      e.preventDefault();
      selectGame(activeIndex + 1, { playSound: true, direction: 1 });
    } else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
      e.preventDefault();
      selectGame(activeIndex - 1, { playSound: true, direction: -1 });
    } else if (e.key === 'Home') {
      e.preventDefault();
      selectGame(0, { playSound: true, direction: -1 });
    } else if (e.key === 'End') {
      e.preventDefault();
      selectGame(GAMES.length - 1, { playSound: true, direction: 1 });
    } else if (e.key === 'Enter' || e.key === ' ') {
      if (target && (target.tagName === 'A' || target.tagName === 'BUTTON')) {
        return;
      }
      e.preventDefault();
      enterPlayMode();
    }
  });

  // Horizontal wheel browse on desktop when not playing
  window.addEventListener(
    'wheel',
    (e) => {
      if (isPlaying) return;
      const target = e.target as HTMLElement | null;
      if (target && target.closest('.dock-track')) return;

      const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      if (Math.abs(delta) < 18) return;

      const now = performance.now();
      if (now - lastWheelAt < 210) return;
      lastWheelAt = now;

      const dir = delta > 0 ? 1 : -1;
      selectGame(activeIndex + dir, { playSound: true, direction: dir });
    },
    { passive: true }
  );

  // Touch swipe on hero area to flip between games cleanly on mobile
  let touchStartX = 0;
  let touchStartY = 0;
  const hudHero = document.getElementById('hud-hero') as HTMLElement;
  hudHero.addEventListener(
    'touchstart',
    (e) => {
      if (isPlaying || e.touches.length !== 1) return;
      touchStartX = e.touches[0].clientX;
      touchStartY = e.touches[0].clientY;
    },
    { passive: true }
  );
  hudHero.addEventListener(
    'touchend',
    (e) => {
      if (isPlaying || e.changedTouches.length !== 1) return;
      const dx = e.changedTouches[0].clientX - touchStartX;
      const dy = e.changedTouches[0].clientY - touchStartY;
      if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.4) {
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
      selectGame(idx, { playSound: false, updateHash: false });
    }
  });

  // Gamepad controller support
  const gamepad = new GamepadController({
    onNavigate(delta) {
      if (!isPlaying) selectGame(activeIndex + delta, { playSound: true, direction: delta });
    },
    onPlay() {
      if (!isPlaying) enterPlayMode();
    },
    onReturn() {
      if (isPlaying) exitPlayMode();
    },
    onConnectionChange(connected) {
      gamepadBadge.hidden = !connected;
    },
  });

  // Initial mount
  selectGame(activeIndex, { immediate: true, playSound: false });

  window.addEventListener('beforeunload', () => {
    gamepad.destroy();
    liveStage.destroy();
    ambient.destroy();
  });
}

mountApp();
