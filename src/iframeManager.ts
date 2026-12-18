export interface ManagedCardHooks {
  id: string;
  element: HTMLElement;
  onMount: () => void;
  onUnmount: () => void;
}

interface VisibilityEntry {
  isIntersecting: boolean;
  ratio: number;
}

/**
 * Manages live game iframes with an IntersectionObserver and LRU eviction.
 * Keeps at most `maxActive` (3) live background iframes mounted at a time,
 * or locks down to a single iframe when a card is in Interactive mode so
 * WebGL contexts, audio, and keyboard input never collide.
 */
export class IframeManager {
  private readonly maxActive: number;
  private readonly cards = new Map<string, ManagedCardHooks>();
  private readonly visibility = new Map<string, VisibilityEntry>();
  private readonly mountedIds = new Set<string>();
  private readonly manualLoadedIds = new Set<string>();
  private readonly lruClock = new Map<string, number>();

  private clockTick = 0;
  private autoPlay = true;
  private interactiveId: string | null = null;
  private observer: IntersectionObserver | null = null;
  private rafScheduled = false;
  private onActiveCountChange?: (count: number) => void;

  constructor(maxActive = 3, onActiveCountChange?: (count: number) => void) {
    this.maxActive = maxActive;
    this.onActiveCountChange = onActiveCountChange;

    if (typeof IntersectionObserver !== 'undefined') {
      this.observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            const id = (entry.target as HTMLElement).dataset.gameId;
            if (!id) continue;
            this.visibility.set(id, {
              isIntersecting: entry.isIntersecting,
              ratio: entry.intersectionRatio,
            });
          }
          this.scheduleReconcile();
        },
        {
          root: null,
          rootMargin: '80px 0px',
          threshold: [0, 0.1, 0.25, 0.5, 0.75, 1],
        }
      );
    }

    window.addEventListener('scroll', this.handleViewportChange, { passive: true });
    window.addEventListener('resize', this.handleViewportChange, { passive: true });
  }

  private handleViewportChange = (): void => {
    this.scheduleReconcile();
  };

  private touch(id: string): void {
    this.clockTick += 1;
    this.lruClock.set(id, this.clockTick);
  }

  register(hooks: ManagedCardHooks): void {
    this.cards.set(hooks.id, hooks);
    this.visibility.set(hooks.id, { isIntersecting: false, ratio: 0 });
    this.observer?.observe(hooks.element);
    this.scheduleReconcile();
  }

  unregister(id: string): void {
    const existing = this.cards.get(id);
    if (existing) {
      this.observer?.unobserve(existing.element);
    }
    if (this.mountedIds.has(id)) {
      existing?.onUnmount();
      this.mountedIds.delete(id);
    }
    if (this.interactiveId === id) {
      this.interactiveId = null;
    }
    this.manualLoadedIds.delete(id);
    this.visibility.delete(id);
    this.cards.delete(id);
    this.notifyActiveCount();
  }

  clearAll(): void {
    for (const id of Array.from(this.cards.keys())) {
      this.unregister(id);
    }
  }

  setAutoPlay(enabled: boolean): void {
    if (this.autoPlay === enabled) return;
    this.autoPlay = enabled;
    if (!enabled) {
      // Clear manual slots only if we want a clean pause; keep interactive game running if active.
      this.manualLoadedIds.clear();
    }
    this.reconcile();
  }

  getAutoPlay(): boolean {
    return this.autoPlay;
  }

  setInteractive(id: string | null): void {
    if (this.interactiveId === id) return;
    this.interactiveId = id;
    if (id) {
      this.touch(id);
      this.manualLoadedIds.add(id);
    }
    this.reconcile();
  }

  getInteractiveId(): string | null {
    return this.interactiveId;
  }

  requestLoad(id: string): void {
    if (!this.cards.has(id)) return;
    this.manualLoadedIds.add(id);
    this.touch(id);
    this.reconcile();
  }

  isMounted(id: string): boolean {
    return this.mountedIds.has(id);
  }

  getActiveCount(): number {
    return this.mountedIds.size;
  }

  private scheduleReconcile(): void {
    if (this.rafScheduled) return;
    this.rafScheduled = true;
    requestAnimationFrame(() => {
      this.rafScheduled = false;
      this.reconcile();
    });
  }

  private computeViewportScore(el: HTMLElement): { visible: boolean; ratio: number; distFromCenter: number } {
    const rect = el.getBoundingClientRect();
    const vh = window.innerHeight || 800;
    const vw = window.innerWidth || 1280;

    if (rect.width === 0 || rect.height === 0) {
      return { visible: false, ratio: 0, distFromCenter: Infinity };
    }

    const visibleHeight = Math.max(0, Math.min(rect.bottom, vh) - Math.max(rect.top, 0));
    const visibleWidth = Math.max(0, Math.min(rect.right, vw) - Math.max(rect.left, 0));
    const visibleArea = visibleHeight * visibleWidth;
    const totalArea = rect.width * rect.height;
    const ratio = totalArea > 0 ? visibleArea / totalArea : 0;

    // Slight vertical margin so cards just peeking in can warm up when slots are open
    const expandedVisible = rect.bottom > -80 && rect.top < vh + 80;
    const cardCenter = rect.top + rect.height / 2;
    const viewportCenter = vh / 2;
    const distFromCenter = Math.abs(cardCenter - viewportCenter);

    return {
      visible: expandedVisible,
      ratio,
      distFromCenter,
    };
  }

  reconcile(): void {
    const desiredIds = new Set<string>();

    if (this.interactiveId && this.cards.has(this.interactiveId)) {
      // Lock exclusively to the active interactive game to avoid keyboard/audio collisions
      desiredIds.add(this.interactiveId);
    } else if (this.autoPlay) {
      const candidates: Array<{
        id: string;
        ratio: number;
        dist: number;
        manual: boolean;
        alreadyMounted: boolean;
        lru: number;
      }> = [];

      for (const [id, hooks] of this.cards.entries()) {
        const score = this.computeViewportScore(hooks.element);
        const obs = this.visibility.get(id);
        const isVisible = score.visible || (obs?.isIntersecting ?? false);
        if (!isVisible) continue;

        candidates.push({
          id,
          ratio: Math.max(score.ratio, obs?.ratio ?? 0),
          dist: score.distFromCenter,
          manual: this.manualLoadedIds.has(id),
          alreadyMounted: this.mountedIds.has(id),
          lru: this.lruClock.get(id) ?? 0,
        });
      }

      candidates.sort((a, b) => {
        // Prioritize visible manually-triggered cards
        if (a.manual !== b.manual) return a.manual ? -1 : 1;
        // Prioritize significantly more visible cards (with hysteresis to prevent thrashing)
        const ratioDiff = b.ratio - a.ratio;
        if (Math.abs(ratioDiff) > 0.18) return ratioDiff;
        // Keep already mounted cards when visibility is similar
        if (a.alreadyMounted !== b.alreadyMounted && Math.abs(a.dist - b.dist) < 220) {
          return a.alreadyMounted ? -1 : 1;
        }
        // Closer to viewport center wins
        if (Math.abs(a.dist - b.dist) > 20) return a.dist - b.dist;
        // LRU tie-breaker (most recently used stays)
        return b.lru - a.lru;
      });

      for (const candidate of candidates.slice(0, this.maxActive)) {
        desiredIds.add(candidate.id);
      }

      // Prune manualLoadedIds that scrolled far out of view so they don't stick forever
      for (const id of Array.from(this.manualLoadedIds)) {
        if (!desiredIds.has(id)) {
          this.manualLoadedIds.delete(id);
        }
      }
    } else {
      // Auto-Play paused: only keep explicitly requested cards (capped by maxActive via LRU)
      const manualCandidates = Array.from(this.manualLoadedIds)
        .filter((id) => this.cards.has(id))
        .sort((a, b) => (this.lruClock.get(b) ?? 0) - (this.lruClock.get(a) ?? 0));

      for (const id of manualCandidates.slice(0, this.maxActive)) {
        desiredIds.add(id);
      }
      // Trim evicted manual IDs
      for (const id of manualCandidates.slice(this.maxActive)) {
        this.manualLoadedIds.delete(id);
      }
    }

    // 1. Unmount any currently mounted iframes that are no longer desired
    for (const id of Array.from(this.mountedIds)) {
      if (!desiredIds.has(id)) {
        const hooks = this.cards.get(id);
        hooks?.onUnmount();
        this.mountedIds.delete(id);
      }
    }

    // 2. Mount newly desired iframes
    for (const id of desiredIds) {
      if (!this.mountedIds.has(id)) {
        const hooks = this.cards.get(id);
        if (hooks) {
          this.mountedIds.add(id);
          this.touch(id);
          hooks.onMount();
        }
      }
    }

    this.notifyActiveCount();
  }

  private notifyActiveCount(): void {
    this.onActiveCountChange?.(this.mountedIds.size);
  }
}
