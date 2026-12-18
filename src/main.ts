import './styles.css';
import { CATEGORIES, GAMES, GITHUB_PROFILE_URL, type GameCategory, type GameItem } from './data/games';
import { IframeManager } from './iframeManager';
import { GameCard } from './components/gameCard';
import { ICONS } from './icons';

function matchesFilter(game: GameItem, category: GameCategory, query: string): boolean {
  if (category !== 'All' && game.category !== category) {
    return false;
  }

  if (!query) return true;
  const q = query.toLowerCase();
  const haystack = [
    game.title,
    game.genre,
    game.category,
    game.description,
    ...game.tags,
  ]
    .join(' ')
    .toLowerCase();

  return haystack.includes(q);
}

function renderShell(root: HTMLElement): void {
  const categoryCounts = new Map<GameCategory, number>();
  categoryCounts.set('All', GAMES.length);
  for (const game of GAMES) {
    categoryCounts.set(game.category, (categoryCounts.get(game.category) ?? 0) + 1);
  }

  const pillsHtml = CATEGORIES.map((cat) => {
    const count = categoryCounts.get(cat) ?? 0;
    const active = cat === 'All' ? ' is-active' : '';
    return `
      <button
        type="button"
        class="filter-pill${active}"
        data-category="${cat}"
        aria-pressed="${cat === 'All'}"
      >
        <span>${cat}</span>
        <span class="pill-count">${count}</span>
      </button>
    `;
  }).join('');

  root.innerHTML = `
    <div class="arcade-bg" aria-hidden="true">
      <div class="arcade-grid"></div>
      <div class="arcade-glow arcade-glow--crimson"></div>
      <div class="arcade-glow arcade-glow--amber"></div>
      <div class="arcade-glow arcade-glow--cyan"></div>
      <div class="arcade-scanlines"></div>
    </div>

    <header class="hero">
      <div class="container">
        <div class="hero-topline">
          <div class="studio-eyebrow">
            <span class="eyebrow-dot"></span>
            <span>KUNGFUDOOM ARCADE ARCHIVE</span>
          </div>
          <a
            href="${GITHUB_PROFILE_URL}"
            target="_blank"
            rel="noopener noreferrer"
            class="hero-github-link"
          >
            ${ICONS.github}
            <span>github.com/kungFuDOOM</span>
          </a>
        </div>

        <div class="hero-main">
          <h1 class="wordmark">
            <span class="wordmark-kungfu">KUNGFU</span><span class="wordmark-games">GAMES</span>
          </h1>
          <p class="hero-tagline">
            Playable browser games by KungFuDOOM. Every card runs a live demo right in the background.
          </p>
        </div>

        <div class="stats-strip" role="list" aria-label="Arcade statistics">
          <div class="stat-item" role="listitem">
            <span class="stat-value">13</span>
            <span class="stat-label">Playable Games</span>
          </div>
          <div class="stat-divider" aria-hidden="true"></div>
          <div class="stat-item" role="listitem">
            <span class="stat-value stat-value--live">
              <span class="stat-live-dot"></span>
              <span id="live-slot-readout">Live</span>
            </span>
            <span class="stat-label">Live Background Demos</span>
          </div>
          <div class="stat-divider" aria-hidden="true"></div>
          <div class="stat-item" role="listitem">
            <span class="stat-value">WebGL</span>
            <span class="stat-label">Browser Native</span>
          </div>
          <div class="stat-divider" aria-hidden="true"></div>
          <a
            href="${GITHUB_PROFILE_URL}"
            target="_blank"
            rel="noopener noreferrer"
            class="stat-item stat-item--link"
            role="listitem"
          >
            <span class="stat-value stat-value--gh">${ICONS.github}<span>Open Source</span></span>
            <span class="stat-label">KungFuDOOM on GitHub</span>
          </a>
        </div>
      </div>
    </header>

    <section class="control-bar" aria-label="Filter and search games">
      <div class="container control-bar-inner">
        <div class="filter-pills" role="group" aria-label="Filter by genre">
          ${pillsHtml}
        </div>

        <div class="control-tools">
          <div class="search-wrap">
            <span class="search-icon">${ICONS.search}</span>
            <input
              id="game-search"
              type="search"
              class="search-input"
              placeholder="Search titles, genres, tags..."
              autocomplete="off"
              aria-label="Search games by title, genre, description, or tags"
            />
            <button
              id="search-clear"
              type="button"
              class="search-clear"
              aria-label="Clear search"
              hidden
            >
              ${ICONS.close}
            </button>
          </div>

          <div class="control-meta">
            <span id="visible-count" class="visible-count" aria-live="polite">
              Showing ${GAMES.length} of ${GAMES.length} games
            </span>

            <label class="autoplay-toggle" for="autoplay-checkbox">
              <input id="autoplay-checkbox" type="checkbox" checked />
              <span class="toggle-track" aria-hidden="true">
                <span class="toggle-thumb"></span>
              </span>
              <span class="toggle-label">Auto-Play Demos</span>
            </label>
          </div>
        </div>
      </div>
    </section>

    <main class="showcase-main">
      <div class="container">
        <div id="games-grid" class="games-grid" aria-label="Playable games showcase"></div>

        <div id="empty-state" class="empty-state" hidden>
          <div class="empty-icon">${ICONS.spark}</div>
          <h2 class="empty-title">No Matching Cabinets</h2>
          <p class="empty-copy">
            No games matched your current filter. Clear your search or switch back to all genres.
          </p>
          <button id="reset-filters" type="button" class="btn btn-primary">
            Show All 13 Games
          </button>
        </div>
      </div>
    </main>

    <footer class="site-footer">
      <div class="container footer-inner">
        <div class="footer-brand">
          <span class="footer-wordmark">KUNGFUGAMES</span>
          <span class="footer-sub">Built by KungFuDOOM. All 13 games run natively in the browser.</span>
        </div>
        <div class="footer-links">
          <span class="footer-hint">Tip: Press <kbd>ESC</kbd> or click Exit Demo to leave interactive mode.</span>
          <a
            href="${GITHUB_PROFILE_URL}"
            target="_blank"
            rel="noopener noreferrer"
            class="footer-gh-link"
          >
            ${ICONS.github}
            <span>GitHub</span>
          </a>
        </div>
      </div>
    </footer>
  `;
}

function initApp(): void {
  const root = document.getElementById('app');
  if (!root) return;

  renderShell(root);

  const gridEl = document.getElementById('games-grid') as HTMLElement;
  const emptyStateEl = document.getElementById('empty-state') as HTMLElement;
  const visibleCountEl = document.getElementById('visible-count') as HTMLElement;
  const liveSlotReadoutEl = document.getElementById('live-slot-readout') as HTMLElement;
  const searchInput = document.getElementById('game-search') as HTMLInputElement;
  const searchClearBtn = document.getElementById('search-clear') as HTMLButtonElement;
  const autoPlayCheckbox = document.getElementById('autoplay-checkbox') as HTMLInputElement;
  const resetFiltersBtn = document.getElementById('reset-filters') as HTMLButtonElement;
  const filterButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('.filter-pill'));

  let activeCategory: GameCategory = 'All';
  let searchQuery = '';
  let activeInteractiveId: string | null = null;

  const cards = new Map<string, GameCard>();
  const registeredIds = new Set<string>();

  const updateLiveReadout = (count: number): void => {
    if (activeInteractiveId) {
      liveSlotReadoutEl.textContent = 'Playing';
    } else if (!iframeManager.getAutoPlay() && count === 0) {
      liveSlotReadoutEl.textContent = 'Paused';
    } else if (count > 0) {
      liveSlotReadoutEl.textContent = `${count} Live`;
    } else {
      liveSlotReadoutEl.textContent = 'Live';
    }
  };

  const iframeManager = new IframeManager(3, updateLiveReadout);

  const exitInteractive = (id?: string): void => {
    const targetId = id ?? activeInteractiveId;
    if (!targetId) return;
    if (activeInteractiveId !== targetId) return;

    activeInteractiveId = null;
    cards.get(targetId)?.setInteractive(false);
    iframeManager.setInteractive(null);
    updateLiveReadout(iframeManager.getActiveCount());
  };

  const enterInteractive = (id: string): void => {
    if (activeInteractiveId && activeInteractiveId !== id) {
      cards.get(activeInteractiveId)?.setInteractive(false);
    }

    activeInteractiveId = id;
    const card = cards.get(id);
    if (!card) return;

    iframeManager.setInteractive(id);
    card.setInteractive(true);
    updateLiveReadout(iframeManager.getActiveCount());

    // Smoothly bring the active cabinet comfortably into view if partially cut off
    const rect = card.element.getBoundingClientRect();
    const headerOffset = 92;
    if (rect.top < headerOffset || rect.bottom > window.innerHeight) {
      card.element.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  const registerCard = (card: GameCard): void => {
    if (registeredIds.has(card.game.id)) return;
    registeredIds.add(card.game.id);
    iframeManager.register({
      id: card.game.id,
      element: card.element,
      onMount: () => card.mountIframe(),
      onUnmount: () => card.unmountIframe(),
    });
  };

  const unregisterCard = (card: GameCard): void => {
    if (!registeredIds.has(card.game.id)) return;
    if (activeInteractiveId === card.game.id) {
      exitInteractive(card.game.id);
    }
    registeredIds.delete(card.game.id);
    iframeManager.unregister(card.game.id);
  };

  // Instantiate all 13 cards once in fixed DOM order to prevent iframe reloads when filtering
  for (const game of GAMES) {
    const card = new GameCard(game, {
      onEnterInteractive: (id) => enterInteractive(id),
      onExitInteractive: (id) => exitInteractive(id),
      onRequestLoad: (id) => iframeManager.requestLoad(id),
    });
    cards.set(game.id, card);
    gridEl.appendChild(card.element);
  }

  const applyFilters = (): void => {
    const trimmed = searchQuery.trim();
    const matchingCards: GameCard[] = [];

    for (const game of GAMES) {
      const card = cards.get(game.id);
      if (!card) continue;

      const visible = matchesFilter(game, activeCategory, trimmed);
      card.setHidden(!visible);

      if (visible) {
        matchingCards.push(card);
        registerCard(card);
      } else {
        unregisterCard(card);
      }
    }

    // Spotlight the first visible card across 2 columns whenever count is 1 or odd >= 3
    // This guarantees a balanced desktop 2-column grid for All (13) and every single genre filter
    const shouldSpotlightFirst =
      matchingCards.length === 1 || (matchingCards.length >= 3 && matchingCards.length % 2 === 1);

    matchingCards.forEach((card, index) => {
      card.setFeatured(shouldSpotlightFirst && index === 0);
    });

    const count = matchingCards.length;
    visibleCountEl.textContent = `Showing ${count} of ${GAMES.length} games`;
    emptyStateEl.hidden = count > 0;
    gridEl.hidden = count === 0;

    iframeManager.reconcile();
  };

  // Genre filter pills
  for (const btn of filterButtons) {
    btn.addEventListener('click', () => {
      const cat = btn.dataset.category as GameCategory;
      if (!cat || cat === activeCategory) return;

      activeCategory = cat;
      for (const b of filterButtons) {
        const isSelected = b.dataset.category === cat;
        b.classList.toggle('is-active', isSelected);
        b.setAttribute('aria-pressed', String(isSelected));
      }
      applyFilters();
    });
  }

  // Live search input
  searchInput.addEventListener('input', () => {
    searchQuery = searchInput.value;
    searchClearBtn.hidden = searchQuery.length === 0;
    applyFilters();
  });

  searchClearBtn.addEventListener('click', () => {
    searchInput.value = '';
    searchQuery = '';
    searchClearBtn.hidden = true;
    searchInput.focus();
    applyFilters();
  });

  // Auto-Play Demos toggle
  autoPlayCheckbox.addEventListener('change', () => {
    iframeManager.setAutoPlay(autoPlayCheckbox.checked);
    updateLiveReadout(iframeManager.getActiveCount());
  });

  // Reset filters from empty state
  resetFiltersBtn.addEventListener('click', () => {
    activeCategory = 'All';
    searchQuery = '';
    searchInput.value = '';
    searchClearBtn.hidden = true;
    for (const b of filterButtons) {
      const isSelected = b.dataset.category === 'All';
      b.classList.toggle('is-active', isSelected);
      b.setAttribute('aria-pressed', String(isSelected));
    }
    applyFilters();
  });

  // Escape exits interactive mode
  window.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && activeInteractiveId) {
      exitInteractive();
    }
  });

  // Initial render
  applyFilters();
}

initApp();
