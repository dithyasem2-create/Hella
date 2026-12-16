import React, { useEffect, useRef, useState } from "react";

interface VirtualListProps<T> {
  items: T[];
  getKey: (item: T, index: number) => string;
  /** Return the inner content of each <li> row */
  renderItem: (item: T, index: number) => React.ReactNode;
  itemClassName?: string | ((item: T, index: number) => string);
  estimateRowHeight: number;
  /** Below or equal to this count, renders inline without a nested scroll box */
  threshold?: number;
  maxHeight?: number;
  overscan?: number;
  className?: string;
}

/**
 * Renders normally for typical list sizes to preserve the planner's natural
 * document scroll, and switches to windowed rAF-throttled virtualization once
 * a list grows large (keeping only visible rows mounted in the DOM).
 */
export function VirtualList<T>({
  items,
  getKey,
  renderItem,
  itemClassName = "",
  estimateRowHeight,
  threshold = 50,
  maxHeight = 520,
  overscan = 6,
  className = "",
}: VirtualListProps<T>) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const [scrollTop, setScrollTop] = useState(0);
  const [viewportHeight, setViewportHeight] = useState(maxHeight);

  const shouldVirtualize = items.length > threshold;

  useEffect(() => {
    if (!shouldVirtualize) return;
    const el = containerRef.current;
    if (!el) return;

    const updateHeight = () => {
      const h = el.clientHeight;
      if (h > 0) setViewportHeight(h);
    };
    updateHeight();

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver(updateHeight);
      ro.observe(el);
    }

    const onScroll = () => {
      if (rafRef.current !== null) return;
      rafRef.current = requestAnimationFrame(() => {
        rafRef.current = null;
        if (containerRef.current) {
          setScrollTop(containerRef.current.scrollTop);
        }
      });
    };

    el.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      el.removeEventListener("scroll", onScroll);
      ro?.disconnect();
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [shouldVirtualize]);

  const resolveClass = (item: T, idx: number) =>
    typeof itemClassName === "function" ? itemClassName(item, idx) : itemClassName;

  if (!shouldVirtualize) {
    return (
      <ul className={className}>
        {items.map((item, idx) => (
          <li key={getKey(item, idx)} className={`list-row-opt ${resolveClass(item, idx)}`}>
            {renderItem(item, idx)}
          </li>
        ))}
      </ul>
    );
  }

  const totalHeight = items.length * estimateRowHeight;
  const startIndex = Math.max(0, Math.floor(scrollTop / estimateRowHeight) - overscan);
  const visibleCount = Math.ceil(viewportHeight / estimateRowHeight) + overscan * 2;
  const endIndex = Math.min(items.length - 1, startIndex + visibleCount);

  const visibleNodes: React.ReactNode[] = [];
  for (let i = startIndex; i <= endIndex; i++) {
    const item = items[i];
    visibleNodes.push(
      <li
        key={getKey(item, i)}
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          height: `${estimateRowHeight}px`,
          transform: `translate3d(0, ${i * estimateRowHeight}px, 0)`,
        }}
        className={`overflow-hidden border-b border-[var(--border-paper)] ${resolveClass(item, i)}`}
      >
        {renderItem(item, i)}
      </li>
    );
  }

  return (
    <div
      ref={containerRef}
      style={{ maxHeight: `${maxHeight}px`, overscrollBehavior: "contain" }}
      className="overflow-y-auto relative"
    >
      <ul
        style={{ height: `${totalHeight}px`, position: "relative" }}
        className={className}
      >
        {visibleNodes}
      </ul>
    </div>
  );
}
