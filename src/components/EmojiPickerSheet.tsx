import React, {
  memo,
  useDeferredValue,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Loader2, Search, X } from "lucide-react";
import {
  EMOJI_CATEGORIES,
  EmojiCategoryId,
  EmojiEntry,
  getCachedAllEmojis,
  getCachedEmojiCategory,
  loadAllEmojis,
  loadEmojiCategory,
  searchEmojis,
} from "../data/emojis";

const MIN_CELL_PX = 44;
const GRID_GAP_PX = 4;
const ROW_OVERSCAN = 3;

interface VirtualEmojiGridProps {
  items: EmojiEntry[];
  onPick: (emoji: string) => void;
  scrollTop: number;
  viewportHeight: number;
  containerWidth: number;
}

/**
 * Windowed 2D emoji grid: renders only the rows intersecting the scroll
 * viewport (plus a small overscan) positioned via GPU-composited translate3d.
 */
const VirtualEmojiGrid: React.FC<VirtualEmojiGridProps> = memo(({
  items,
  onPick,
  scrollTop,
  viewportHeight,
  containerWidth,
}) => {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const [offsetTop, setOffsetTop] = useState(0);

  useLayoutEffect(() => {
    const el = wrapperRef.current;
    if (el) {
      const next = el.offsetTop;
      setOffsetTop((prev) => (prev === next ? prev : next));
    }
  });

  const safeWidth = Math.max(containerWidth, MIN_CELL_PX);
  const columns = Math.max(
    1,
    Math.floor((safeWidth + GRID_GAP_PX) / (MIN_CELL_PX + GRID_GAP_PX))
  );
  const cellSize = Math.max(
    MIN_CELL_PX,
    (safeWidth - GRID_GAP_PX * (columns - 1)) / columns
  );
  const rowHeight = cellSize + GRID_GAP_PX;
  const totalRows = Math.ceil(items.length / columns);
  const totalHeight = totalRows > 0 ? totalRows * rowHeight - GRID_GAP_PX : 0;

  const relScrollTop = Math.max(0, scrollTop - offsetTop);
  const startRow = Math.max(0, Math.floor(relScrollTop / rowHeight) - ROW_OVERSCAN);
  const visibleRowCount =
    Math.ceil(Math.max(viewportHeight, 200) / rowHeight) + ROW_OVERSCAN * 2;
  const endRow = Math.min(totalRows - 1, startRow + visibleRowCount);

  const rows: React.ReactNode[] = [];
  for (let r = startRow; r <= endRow; r++) {
    const startIdx = r * columns;
    const endIdx = Math.min(items.length, startIdx + columns);
    const rowItems: React.ReactNode[] = [];
    for (let i = startIdx; i < endIdx; i++) {
      const item = items[i];
      rowItems.push(
        <button
          key={item.emoji}
          type="button"
          onClick={() => onPick(item.emoji)}
          title={item.name}
          aria-label={`Add ${item.name || item.emoji} sticker`}
          className="font-emoji min-h-[44px] min-w-[44px] w-full h-full rounded-lg bg-[var(--bg-paper-alt)]/75 hover:bg-[var(--bg-paper-alt)] border border-transparent hover:border-[var(--border-paper)] text-[26px] leading-none flex items-center justify-center active:scale-90 transition-transform"
        >
          {item.emoji}
        </button>
      );
    }

    rows.push(
      <div
        key={r}
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          height: `${cellSize}px`,
          transform: `translate3d(0, ${r * rowHeight}px, 0)`,
          display: "grid",
          gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
          gap: `${GRID_GAP_PX}px`,
        }}
      >
        {rowItems}
      </div>
    );
  }

  return (
    <div
      ref={wrapperRef}
      style={{ position: "relative", height: `${totalHeight}px` }}
    >
      {rows}
    </div>
  );
});

interface EmojiPickerSheetProps {
  open: boolean;
  onClose: () => void;
  onDropSticker: (emoji: string) => void;
  recentEmojis: string[];
  sheetRef: React.RefObject<HTMLDivElement | null>;
}

export const EmojiPickerSheet: React.FC<EmojiPickerSheetProps> = memo(({
  open,
  onClose,
  onDropSticker,
  recentEmojis,
  sheetRef,
}) => {
  const [activeCategory, setActiveCategory] =
    useState<EmojiCategoryId>("smileys");
  const [searchQuery, setSearchQuery] = useState("");
  const deferredSearch = useDeferredValue(searchQuery);
  const [customInput, setCustomInput] = useState("");
  const [categoryItems, setCategoryItems] = useState<EmojiEntry[]>(
    () => getCachedEmojiCategory("smileys") ?? []
  );
  const [allItems, setAllItems] = useState<EmojiEntry[] | null>(() =>
    getCachedAllEmojis()
  );
  const [loading, setLoading] = useState(false);

  const scrollAreaRef = useRef<HTMLDivElement | null>(null);
  const scrollRafRef = useRef<number | null>(null);
  const [scrollTop, setScrollTop] = useState(0);
  const [viewport, setViewport] = useState({ width: 356, height: 220 });

  const trimmedSearch = deferredSearch.trim();
  const isSearching = searchQuery.trim().length > 0;

  // Track scroll container size and rAF-throttled scroll position when open
  useEffect(() => {
    if (!open) return;
    const el = scrollAreaRef.current;
    if (!el) return;

    const measure = () => {
      // Subtract horizontal padding (px-1.5 = 6px each side = 12px)
      const style = window.getComputedStyle(el);
      const padX =
        (parseFloat(style.paddingLeft) || 0) +
        (parseFloat(style.paddingRight) || 0);
      const w = Math.max(MIN_CELL_PX, el.clientWidth - padX);
      const h = Math.max(120, el.clientHeight);
      setViewport((prev) =>
        Math.abs(prev.width - w) < 1 && Math.abs(prev.height - h) < 1
          ? prev
          : { width: w, height: h }
      );
    };
    measure();

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver(measure);
      ro.observe(el);
    }

    const onScroll = () => {
      if (scrollRafRef.current !== null) return;
      scrollRafRef.current = requestAnimationFrame(() => {
        scrollRafRef.current = null;
        if (scrollAreaRef.current) {
          setScrollTop(scrollAreaRef.current.scrollTop);
        }
      });
    };

    el.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      el.removeEventListener("scroll", onScroll);
      ro?.disconnect();
      if (scrollRafRef.current !== null) {
        cancelAnimationFrame(scrollRafRef.current);
        scrollRafRef.current = null;
      }
    };
  }, [open]);

  // Lazy-load only the active category when opened or switched
  useEffect(() => {
    if (!open || activeCategory === "recent") return;
    const cached = getCachedEmojiCategory(activeCategory);
    if (cached) {
      setCategoryItems(cached);
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    void loadEmojiCategory(activeCategory).then((entries) => {
      if (!cancelled) {
        setCategoryItems(entries);
        setLoading(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [open, activeCategory]);

  // Lazy-load all remaining categories only once when user starts searching
  useEffect(() => {
    if (!open || !isSearching || allItems) return;
    let cancelled = false;
    setLoading(true);
    void loadAllEmojis().then((entries) => {
      if (!cancelled) {
        setAllItems(entries);
        setLoading(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [open, isSearching, allItems]);

  // Reset scroll to top when switching category or search term
  useEffect(() => {
    if (scrollAreaRef.current) {
      scrollAreaRef.current.scrollTop = 0;
    }
    setScrollTop(0);
  }, [activeCategory, trimmedSearch]);

  const searchResults = useMemo(() => {
    if (!trimmedSearch || !allItems) return [];
    return searchEmojis(allItems, trimmedSearch);
  }, [trimmedSearch, allItems]);

  const recentEntries = useMemo<EmojiEntry[]>(
    () => recentEmojis.map((emoji) => ({ emoji, name: emoji, keywords: "" })),
    [recentEmojis]
  );

  if (!open) return null;

  const handleAddCustom = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = customInput.trim();
    if (!cleaned) return;
    onDropSticker(cleaned);
    setCustomInput("");
  };

  const activeCategoryMeta = EMOJI_CATEGORIES.find(
    (c) => c.id === activeCategory
  );

  return (
    <div className="fixed bottom-0 left-0 right-0 md:left-56 lg:left-60 z-40 pointer-events-none flex justify-center">
      <div
        ref={sheetRef}
        data-sticker-picker="true"
        role="dialog"
        aria-modal="false"
        aria-label="Emoji sticker picker"
        style={{
          paddingBottom: "max(0.375rem, env(safe-area-inset-bottom))",
          paddingLeft: "max(0.5rem, env(safe-area-inset-left))",
          paddingRight: "max(0.5rem, env(safe-area-inset-right))",
        }}
        className="pointer-events-auto paper-card w-full sm:max-w-2xl h-[47dvh] min-h-[300px] max-h-[420px] rounded-t-2xl border-b-0 flex flex-col pt-2"
      >
        {/* Top row: Search box + Close button */}
        <div className="flex items-center gap-1.5 px-1.5 pb-1.5 shrink-0">
          <div className="relative flex-1 min-w-0">
            <Search
              aria-hidden="true"
              className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="search emojis (e.g. cake)..."
              aria-label="Search emojis"
              className="w-full min-h-[44px] pl-9 pr-10 py-1.5 text-sm rounded-lg bg-[var(--input-bg)] border border-[var(--border-paper)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)]/60"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                aria-label="Clear emoji search"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center absolute right-0 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sticker picker"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg border border-[var(--border-paper)] bg-[var(--bg-paper-alt)] hover:opacity-85 shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Custom type/paste any emoji row */}
        <form onSubmit={handleAddCustom} className="px-1.5 pb-1.5 shrink-0">
          <label
            htmlFor="custom-emoji-input"
            className="block text-[11px] leading-tight text-[var(--text-muted)] mb-1 px-0.5"
          >
            type or paste any emoji
          </label>
          <div className="flex items-center gap-1.5">
            <input
              id="custom-emoji-input"
              type="text"
              value={customInput}
              onChange={(e) => setCustomInput(e.target.value)}
              placeholder="type or paste any emoji..."
              className="font-emoji flex-1 min-w-0 min-h-[44px] px-3 py-1.5 text-base rounded-lg bg-[var(--input-bg)] border border-[var(--border-paper)] text-[var(--text-primary)] placeholder:font-typewriter placeholder:text-xs placeholder:text-[var(--text-muted)]/60"
            />
            <button
              type="submit"
              disabled={!customInput.trim()}
              style={{
                backgroundColor: "var(--accent-primary)",
                color: "var(--accent-primary-ink)",
              }}
              className="min-h-[44px] min-w-[56px] px-4 rounded-lg font-bold text-sm flex items-center justify-center hover:opacity-90 disabled:opacity-45 shrink-0"
            >
              Add
            </button>
          </div>
        </form>

        {/* Category tabs */}
        <div
          role="tablist"
          aria-label="Emoji categories"
          className="flex items-center gap-1 overflow-x-auto no-scrollbar px-1.5 pb-1.5 border-b border-[var(--border-paper)] shrink-0"
        >
          {EMOJI_CATEGORIES.map((cat) => {
            const isActive = !isSearching && activeCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => {
                  setSearchQuery("");
                  setActiveCategory(cat.id);
                }}
                style={{
                  backgroundColor: isActive
                    ? "var(--accent-secondary)"
                    : "var(--bg-paper-alt)",
                  color: isActive
                    ? "var(--accent-secondary-ink)"
                    : "var(--text-primary)",
                  borderColor: isActive
                    ? "var(--accent-secondary)"
                    : "var(--border-paper)",
                }}
                className="min-h-[44px] min-w-[44px] px-2.5 rounded-lg border text-xs font-bold whitespace-nowrap shrink-0 flex items-center justify-center gap-1"
              >
                <span aria-hidden="true" className="font-emoji text-base leading-none">
                  {cat.icon}
                </span>
                <span>{cat.label}</span>
              </button>
            );
          })}
        </div>

        {/* Scrollable virtualized emoji grid (only active category or search results) */}
        <div
          ref={scrollAreaRef}
          style={{ overscrollBehavior: "contain" }}
          className="relative flex-1 min-h-0 overflow-y-auto px-1.5 pt-2 pb-1 space-y-2.5"
        >
          {isSearching ? (
            loading && !allItems ? (
              <div className="flex items-center justify-center gap-2 py-8 text-xs text-[var(--text-muted)]">
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>loading emojis...</span>
              </div>
            ) : searchResults.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)] text-center py-8 px-4">
                no emojis matched &ldquo;{trimmedSearch}&rdquo;. you can type or
                paste any emoji in the box above.
              </p>
            ) : (
              <div>
                <p className="text-[11px] text-[var(--text-muted)] px-1 mb-1">
                  {searchResults.length}{" "}
                  {searchResults.length === 1 ? "match" : "matches"}
                </p>
                <VirtualEmojiGrid
                  items={searchResults}
                  onPick={onDropSticker}
                  scrollTop={scrollTop}
                  viewportHeight={viewport.height}
                  containerWidth={viewport.width}
                />
              </div>
            )
          ) : activeCategory === "recent" ? (
            recentEntries.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)] text-center py-8 px-4">
                no recent emojis yet. tap any emoji to add it to your page.
              </p>
            ) : (
              <div>
                <p className="text-[11px] text-[var(--text-muted)] px-1 mb-1">
                  Recent ({recentEntries.length})
                </p>
                <VirtualEmojiGrid
                  items={recentEntries}
                  onPick={onDropSticker}
                  scrollTop={scrollTop}
                  viewportHeight={viewport.height}
                  containerWidth={viewport.width}
                />
              </div>
            )
          ) : (
            <>
              {recentEmojis.length > 0 && (
                <div>
                  <p className="text-[11px] text-[var(--text-muted)] px-1 mb-1">
                    Recent
                  </p>
                  <div className="flex items-center gap-1 overflow-x-auto no-scrollbar pb-0.5">
                    {recentEmojis.map((emoji) => (
                      <button
                        key={`recent-${emoji}`}
                        type="button"
                        onClick={() => onDropSticker(emoji)}
                        aria-label={`Add recent ${emoji} sticker`}
                        className="font-emoji min-h-[44px] min-w-[44px] rounded-lg bg-[var(--bg-paper-alt)] border border-[var(--border-paper)] text-[26px] leading-none flex items-center justify-center shrink-0 active:scale-90 transition-transform"
                      >
                        {emoji}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <p className="text-[11px] text-[var(--text-muted)] px-1 mb-1">
                  {activeCategoryMeta?.label}
                </p>
                {loading && categoryItems.length === 0 ? (
                  <div className="flex items-center justify-center gap-2 py-8 text-xs text-[var(--text-muted)]">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>loading...</span>
                  </div>
                ) : (
                  <VirtualEmojiGrid
                    items={categoryItems}
                    onPick={onDropSticker}
                    scrollTop={scrollTop}
                    viewportHeight={viewport.height}
                    containerWidth={viewport.width}
                  />
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
});
