import React, { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, LayoutGrid, X } from "lucide-react";
import { PageId } from "../types";

export interface NavTab {
  id: PageId;
  label: string;
  tapeBg: string;
  tapeFg: string;
  tilt: string;
}

export const NAV_TABS: NavTab[] = [
  { id: "today", label: "Today", tapeBg: "#ff4fa3", tapeFg: "#0d0a14", tilt: "-rotate-1" },
  { id: "month", label: "Month", tapeBg: "#cbb2ff", tapeFg: "#0d0a14", tilt: "rotate-1" },
  { id: "year", label: "Year", tapeBg: "#7b3fe4", tapeFg: "#fff7fc", tilt: "-rotate-1" },
  { id: "track", label: "Track", tapeBg: "#ffc2dd", tapeFg: "#0d0a14", tilt: "rotate-1" },
  { id: "lists", label: "Lists", tapeBg: "#4b1d8f", tapeFg: "#fff7fc", tilt: "-rotate-1" },
  { id: "hella", label: "Hella", tapeBg: "#ff4fa3", tapeFg: "#0d0a14", tilt: "rotate-1" },
  { id: "money", label: "Money", tapeBg: "#7b3fe4", tapeFg: "#fff7fc", tilt: "-rotate-1" },
  { id: "drawer", label: "Junk Drawer", tapeBg: "#cbb2ff", tapeFg: "#0d0a14", tilt: "rotate-1" },
  { id: "wrapped", label: "Wrapped", tapeBg: "#7b3fe4", tapeFg: "#fff7fc", tilt: "-rotate-1" },
  { id: "countdowns", label: "Countdowns", tapeBg: "#ffc2dd", tapeFg: "#0d0a14", tilt: "rotate-1" },
];

interface BinderNavProps {
  activePage: PageId;
  onSelectPage: (page: PageId) => void;
  yearLabel: string;
}

export const BinderNav: React.FC<BinderNavProps> = React.memo(({
  activePage,
  onSelectPage,
  yearLabel,
}) => {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const tabRefs = useRef<Partial<Record<PageId, HTMLButtonElement | null>>>({});
  const hasMountedRef = useRef(false);

  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);

  const updateScrollArrows = useCallback(() => {
    const el = scrollRef.current;
    if (!el || el.clientWidth === 0) {
      setCanScrollLeft(false);
      setCanScrollRight(false);
      return;
    }
    const left = el.scrollLeft > 2;
    const right = el.scrollWidth - el.clientWidth - el.scrollLeft > 2;
    setCanScrollLeft((prev) => (prev === left ? prev : left));
    setCanScrollRight((prev) => (prev === right ? prev : right));
  }, []);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;

    updateScrollArrows();
    el.addEventListener("scroll", updateScrollArrows, { passive: true });
    el.addEventListener("scrollend", updateScrollArrows, { passive: true });

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver(updateScrollArrows);
      ro.observe(el);
    } else {
      window.addEventListener("resize", updateScrollArrows, { passive: true });
    }

    let cancelled = false;
    if (document.fonts?.ready) {
      void document.fonts.ready.then(() => {
        if (!cancelled) updateScrollArrows();
      });
    }

    return () => {
      cancelled = true;
      el.removeEventListener("scroll", updateScrollArrows);
      el.removeEventListener("scrollend", updateScrollArrows);
      if (ro) {
        ro.disconnect();
      } else {
        window.removeEventListener("resize", updateScrollArrows);
      }
    };
  }, [updateScrollArrows]);

  // Center the active tab inside the horizontal strip without shifting vertical scroll
  useEffect(() => {
    const container = scrollRef.current;
    const btn = tabRefs.current[activePage];
    if (!container || !btn || container.clientWidth === 0) {
      updateScrollArrows();
      return;
    }

    const maxScroll = Math.max(0, container.scrollWidth - container.clientWidth);
    const targetLeft =
      btn.offsetLeft - (container.clientWidth - btn.offsetWidth) / 2;
    const clamped = Math.max(0, Math.min(maxScroll, Math.round(targetLeft)));
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const behavior: ScrollBehavior =
      hasMountedRef.current && !prefersReduced ? "smooth" : "auto";
    hasMountedRef.current = true;

    container.scrollTo({ left: clamped, behavior });
    updateScrollArrows();
    const timer = window.setTimeout(updateScrollArrows, 380);
    return () => window.clearTimeout(timer);
  }, [activePage, updateScrollArrows]);

  // Close the "More" sheet on Escape
  useEffect(() => {
    if (!sheetOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSheetOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [sheetOpen]);

  const scrollTabsBy = useCallback(
    (delta: number) => {
      const container = scrollRef.current;
      if (!container) return;
      const prefersReduced =
        typeof window !== "undefined" &&
        window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
      container.scrollBy({
        left: delta,
        behavior: prefersReduced ? "auto" : "smooth",
      });
      window.setTimeout(updateScrollArrows, 380);
    },
    [updateScrollArrows]
  );

  const handleSelectFromSheet = useCallback(
    (page: PageId) => {
      setSheetOpen(false);
      onSelectPage(page);
    },
    [onSelectPage]
  );

  return (
    <>
      {/* Mobile: horizontally scrollable tape-label top bar with edge fades, arrows & More sheet */}
      <nav
        aria-label="Planner sections"
        className="md:hidden bg-[var(--bg-binder)] border-b border-[var(--border-paper)] px-2.5 py-2 flex items-center gap-1.5"
      >
        <div className="relative flex-1 min-w-0">
          <div
            ref={scrollRef}
            data-tab-scroll=""
            className="relative flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5"
          >
            {NAV_TABS.map((tab) => {
              const isActive = activePage === tab.id;
              return (
                <button
                  key={tab.id}
                  ref={(node) => {
                    tabRefs.current[tab.id] = node;
                  }}
                  type="button"
                  onClick={() => onSelectPage(tab.id)}
                  aria-current={isActive ? "page" : undefined}
                  style={{
                    backgroundColor: isActive ? tab.tapeBg : "var(--bg-paper)",
                    color: isActive ? tab.tapeFg : "var(--text-primary)",
                    borderColor: isActive ? tab.tapeBg : "var(--border-paper)",
                  }}
                  className={`min-h-[44px] min-w-[44px] px-3.5 py-1.5 rounded-sm border text-sm font-hand font-bold whitespace-nowrap shrink-0 transition-transform ${
                    isActive ? "scale-[1.03] shadow-sm" : "opacity-85 hover:opacity-100"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {canScrollLeft && (
            <>
              <div
                aria-hidden="true"
                style={{
                  background:
                    "linear-gradient(to right, var(--bg-binder) 45%, transparent)",
                }}
                className="pointer-events-none absolute inset-y-0 left-0 w-12 z-[5]"
              />
              <button
                type="button"
                onClick={() => scrollTabsBy(-180)}
                aria-label="Scroll tabs left"
                className="absolute left-0 top-1/2 -translate-y-1/2 z-10 min-h-[44px] w-8 flex items-center justify-start"
              >
                <span className="w-7 h-7 rounded-full bg-[var(--bg-paper)] border border-[var(--border-paper)] text-[var(--text-primary)] shadow-sm flex items-center justify-center">
                  <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                </span>
              </button>
            </>
          )}

          {canScrollRight && (
            <>
              <div
                aria-hidden="true"
                style={{
                  background:
                    "linear-gradient(to left, var(--bg-binder) 45%, transparent)",
                }}
                className="pointer-events-none absolute inset-y-0 right-0 w-12 z-[5]"
              />
              <button
                type="button"
                onClick={() => scrollTabsBy(180)}
                aria-label="Scroll tabs right"
                className="absolute right-0 top-1/2 -translate-y-1/2 z-10 min-h-[44px] w-8 flex items-center justify-end"
              >
                <span className="w-7 h-7 rounded-full bg-[var(--bg-paper)] border border-[var(--border-paper)] text-[var(--text-primary)] shadow-sm flex items-center justify-center">
                  <ChevronRight className="w-4 h-4" aria-hidden="true" />
                </span>
              </button>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={() => setSheetOpen(true)}
          aria-haspopup="dialog"
          aria-expanded={sheetOpen}
          aria-label="More sections — view all tabs"
          className="shrink-0 min-h-[44px] min-w-[44px] px-2.5 py-1.5 rounded-sm border border-[var(--border-paper)] bg-[var(--bg-paper-alt)] text-[var(--text-primary)] text-xs font-bold flex items-center justify-center gap-1 whitespace-nowrap"
        >
          <LayoutGrid className="w-4 h-4 text-[var(--accent-primary)]" aria-hidden="true" />
          <span>More</span>
        </button>
      </nav>

      {/* Mobile: "More" bottom sheet listing all planner sections */}
      {sheetOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="All planner sections"
          className="md:hidden fixed inset-0 z-50 flex items-end justify-center bg-black/75"
          onClick={() => setSheetOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              paddingBottom: "max(1rem, env(safe-area-inset-bottom))",
            }}
            className="paper-card w-full max-w-lg max-h-[82dvh] overflow-y-auto rounded-t-2xl p-4 sm:p-5 space-y-3"
          >
            <div className="flex items-center justify-between gap-3 border-b border-[var(--border-paper)] pb-2.5">
              <div>
                <h2 className="font-hand text-3xl font-bold leading-none text-[var(--text-primary)]">
                  all sections
                </h2>
                <p className="text-xs text-[var(--text-muted)] mt-1">
                  jump anywhere in one tap
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSheetOpen(false)}
                aria-label="Close sections menu"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-md border border-[var(--border-paper)] bg-[var(--bg-paper-alt)] text-[var(--text-primary)]"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {NAV_TABS.map((tab) => {
                const isActive = activePage === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => handleSelectFromSheet(tab.id)}
                    aria-current={isActive ? "page" : undefined}
                    style={{
                      backgroundColor: isActive ? tab.tapeBg : "var(--bg-paper-alt)",
                      color: isActive ? tab.tapeFg : "var(--text-primary)",
                      borderColor: isActive ? "transparent" : "var(--border-paper)",
                    }}
                    className={`min-h-[48px] px-3 py-2 rounded-md border text-left flex items-center justify-between gap-2 transition-transform ${
                      isActive ? "shadow-sm font-bold" : "opacity-95 hover:opacity-100"
                    }`}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      {!isActive && (
                        <span
                          aria-hidden="true"
                          style={{ backgroundColor: tab.tapeBg }}
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                        />
                      )}
                      <span className="font-hand text-xl font-bold leading-none truncate">
                        {tab.label}
                      </span>
                    </span>
                    {isActive && (
                      <span
                        aria-hidden="true"
                        className="text-xs font-typewriter opacity-80 shrink-0"
                      >
                        ←
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Desktop: Ring-binder left sidebar with metal rings & tape-label tabs */}
      <aside
        aria-label="Planner binder navigation"
        className="hidden md:flex flex-col w-56 lg:w-60 shrink-0 bg-[var(--bg-binder)] border-r border-[var(--border-paper)] relative select-none"
      >
        {/* Binder rings along the right spine */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-[-11px] top-0 bottom-0 flex flex-col justify-evenly py-8 z-20"
        >
          {Array.from({ length: 7 }).map((_, i) => (
            <div key={i} className="flex items-center">
              <div className="w-5 h-3.5 rounded-full border-2 border-[#cbb2ff] bg-gradient-to-b from-[#fff7fc] via-[#cbb2ff] to-[#4b1d8f] shadow-sm" />
            </div>
          ))}
        </div>

        <div className="sticky top-0 pt-6 pb-8 px-4 flex flex-col gap-5">
          <div className="pr-2">
            <p className="font-hand text-3xl font-bold text-[var(--text-primary)] leading-none">
              Plan It Hella
            </p>
            <p className="text-xs text-[var(--text-muted)] mt-1 tabular-nums">
              {yearLabel} planner &amp; junk journal
            </p>
          </div>

          <nav aria-label="Planner sections" className="flex flex-col gap-2 pr-3">
            {NAV_TABS.map((tab) => {
              const isActive = activePage === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onSelectPage(tab.id)}
                  aria-current={isActive ? "page" : undefined}
                  style={{
                    backgroundColor: isActive ? tab.tapeBg : "var(--bg-paper)",
                    color: isActive ? tab.tapeFg : "var(--text-primary)",
                    borderColor: isActive ? "transparent" : "var(--border-paper)",
                  }}
                  className={`w-full min-h-[44px] px-3.5 py-2 text-left rounded-r-md rounded-l-sm border transition-[transform,opacity] flex items-center justify-between gap-2 whitespace-nowrap ${
                    isActive
                      ? `${tab.tilt} translate-x-2 shadow-md font-bold`
                      : "hover:translate-x-1 opacity-90 hover:opacity-100"
                  }`}
                >
                  <span className="font-hand text-xl leading-none">{tab.label}</span>
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="text-xs font-typewriter opacity-80"
                    >
                      ←
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>
      </aside>
    </>
  );
});
