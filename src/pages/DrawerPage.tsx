import React, { memo, useCallback, useMemo, useState } from "react";
import { ExternalLink, Plus, Trash2 } from "lucide-react";
import { DrawerCategory, DrawerItem } from "../types";
import { makeId } from "../utils/storage";
import { RansomTitle } from "../components/RansomTitle";
import { WashiCard } from "../components/WashiCard";
import { VirtualList } from "../components/VirtualList";

interface DrawerPageProps {
  items: DrawerItem[];
  onChangeItems: (items: DrawerItem[]) => void;
}

const CATEGORIES: DrawerCategory[] = [
  "thought",
  "quote",
  "link",
  "song",
  "place",
  "want to buy",
  "recipe",
  "ticket",
];

function isSafeHttpUrl(val?: string): boolean {
  if (!val) return false;
  try {
    const u = new URL(val);
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
}

const DrawerComposer: React.FC<{
  onAddItem: (category: DrawerCategory, title: string, detail?: string) => void;
}> = memo(({ onAddItem }) => {
  const [category, setCategory] = useState<DrawerCategory>("thought");
  const [title, setTitle] = useState("");
  const [detail, setDetail] = useState("");

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) return;
    onAddItem(category, trimmed, detail.trim() || undefined);
    setTitle("");
    setDetail("");
  };

  return (
    <WashiCard title="toss something in" tapeColor="lavender" tapeTilt="left">
      <form onSubmit={handleAdd} className="space-y-3">
        <div className="flex flex-wrap gap-1.5">
          {CATEGORIES.map((cat) => {
            const selected = category === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                aria-pressed={selected}
                style={{
                  backgroundColor: selected
                    ? "var(--accent-primary)"
                    : "var(--bg-paper-alt)",
                  color: selected
                    ? "var(--accent-primary-ink)"
                    : "var(--text-primary)",
                  borderColor: selected
                    ? "var(--accent-primary)"
                    : "var(--border-paper)",
                }}
                className="min-h-[44px] px-3 py-1.5 rounded-md border text-xs font-bold"
              >
                {cat}
              </button>
            );
          })}
        </div>

        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={
              category === "link"
                ? "link title or description..."
                : `save a ${category}...`
            }
            aria-label="Item title"
            className="flex-1 min-w-0 min-h-[44px] px-3 py-2 text-sm rounded-md bg-[var(--input-bg)] border border-[var(--border-paper)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)]/60"
          />
          <input
            type="text"
            value={detail}
            onChange={(e) => setDetail(e.target.value)}
            placeholder={
              category === "link"
                ? "https://..."
                : category === "song"
                  ? "artist / note (optional)"
                  : "note / source (optional)"
            }
            aria-label="Optional detail or URL"
            className="sm:w-56 min-h-[44px] px-3 py-2 text-sm rounded-md bg-[var(--input-bg)] border border-[var(--border-paper)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)]/60"
          />
          <button
            type="submit"
            aria-label="Save to junk drawer"
            style={{
              backgroundColor: "var(--accent-primary)",
              color: "var(--accent-primary-ink)",
            }}
            className="min-h-[44px] px-4 py-2 rounded-md font-bold text-sm flex items-center justify-center gap-1 shrink-0 hover:opacity-90"
          >
            <Plus className="w-4 h-4" />
            <span>save</span>
          </button>
        </div>
      </form>
    </WashiCard>
  );
});

const DrawerItemCard: React.FC<{
  item: DrawerItem;
  idx: number;
  onDelete: (id: string) => void;
}> = memo(({ item, idx, onDelete }) => (
  <WashiCard
    tapeColor={idx % 2 === 0 ? "pink" : "purple"}
    tapeTilt={idx % 2 === 0 ? "left" : "right"}
    className="!mt-2 list-row-opt"
  >
    <div className="flex items-start justify-between gap-2">
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2 text-xs text-[var(--text-muted)] mb-1">
          <span className="font-bold text-[var(--accent-secondary)]">
            {item.category}
          </span>
          <span aria-hidden="true">·</span>
          <span>
            {new Date(item.createdAt).toLocaleDateString(undefined, {
              month: "short",
              day: "numeric",
            })}
          </span>
        </div>
        <p className="text-sm sm:text-base break-words text-[var(--text-primary)]">
          {item.title}
        </p>
        {item.detail && (
          <div className="mt-1.5 text-xs text-[var(--text-muted)] break-all">
            {isSafeHttpUrl(item.detail) ? (
              <a
                href={item.detail}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 underline text-[var(--accent-primary)] hover:opacity-85"
              >
                <span>{item.detail}</span>
                <ExternalLink className="w-3.5 h-3.5 shrink-0" />
              </a>
            ) : (
              <span>{item.detail}</span>
            )}
          </div>
        )}
      </div>
      <button
        type="button"
        onClick={() => onDelete(item.id)}
        aria-label={`Delete ${item.title}`}
        className="min-h-[44px] min-w-[44px] flex items-center justify-center text-[var(--text-muted)] hover:text-[#ff4fa3] shrink-0"
      >
        <Trash2 className="w-4 h-4" />
      </button>
    </div>
  </WashiCard>
));

export const DrawerPage: React.FC<DrawerPageProps> = memo(
  ({ items, onChangeItems }) => {
    const [filter, setFilter] = useState<DrawerCategory | "all">("all");

    const handleAddItem = useCallback(
      (category: DrawerCategory, title: string, detail?: string) => {
        const newItem: DrawerItem = {
          id: makeId("drawer"),
          category,
          title,
          detail,
          createdAt: Date.now(),
        };
        onChangeItems([newItem, ...items]);
      },
      [items, onChangeItems]
    );

    const handleDelete = useCallback(
      (id: string) => {
        onChangeItems(items.filter((i) => i.id !== id));
      },
      [items, onChangeItems]
    );

    const categoryCounts = useMemo(() => {
      const counts: Record<DrawerCategory, number> = {
        thought: 0,
        quote: 0,
        link: 0,
        song: 0,
        place: 0,
        "want to buy": 0,
        recipe: 0,
        ticket: 0,
      };
      for (const item of items) {
        counts[item.category] = (counts[item.category] ?? 0) + 1;
      }
      return counts;
    }, [items]);

    const sorted = useMemo(
      () => [...items].sort((a, b) => b.createdAt - a.createdAt),
      [items]
    );

    const visible = useMemo(
      () =>
        filter === "all" ? sorted : sorted.filter((i) => i.category === filter),
      [sorted, filter]
    );

    const getKey = useCallback((item: DrawerItem) => item.id, []);
    const renderVirtualCard = useCallback(
      (item: DrawerItem, idx: number) => (
        <DrawerItemCard item={item} idx={idx} onDelete={handleDelete} />
      ),
      [handleDelete]
    );

    return (
      <div className="space-y-6">
        <header>
          <RansomTitle text="Junk Drawer" />
          <p className="font-hand text-xl text-[var(--text-muted)] mt-1">
            odds, ends, receipts, quotes, and little things worth keeping
          </p>
        </header>

        <DrawerComposer onAddItem={handleAddItem} />

        {/* Filter bar */}
        <div
          className="flex flex-wrap items-center gap-1.5"
          role="group"
          aria-label="Filter drawer items"
        >
          <button
            type="button"
            onClick={() => setFilter("all")}
            aria-pressed={filter === "all"}
            style={{
              backgroundColor:
                filter === "all" ? "var(--accent-secondary)" : "var(--bg-paper)",
              color:
                filter === "all"
                  ? "var(--accent-secondary-ink)"
                  : "var(--text-primary)",
              borderColor: "var(--border-paper)",
            }}
            className="min-h-[44px] px-3 py-1.5 rounded-md border text-xs font-bold"
          >
            all ({items.length})
          </button>
          {CATEGORIES.map((cat) => {
            const count = categoryCounts[cat];
            const active = filter === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setFilter(cat)}
                aria-pressed={active}
                style={{
                  backgroundColor: active
                    ? "var(--accent-secondary)"
                    : "var(--bg-paper)",
                  color: active
                    ? "var(--accent-secondary-ink)"
                    : "var(--text-primary)",
                  borderColor: "var(--border-paper)",
                }}
                className="min-h-[44px] px-3 py-1.5 rounded-md border text-xs font-bold"
              >
                {cat} ({count})
              </button>
            );
          })}
        </div>

        {/* Saved items */}
        {visible.length === 0 ? (
          <WashiCard tapeColor="purple">
            <p className="text-sm text-[var(--text-muted)] py-4">
              {filter === "all"
                ? "your junk drawer is empty. drop a thought, song, link, or ticket stub above."
                : `no "${filter}" saves yet.`}
            </p>
          </WashiCard>
        ) : visible.length > 60 ? (
          <VirtualList
            items={visible}
            getKey={getKey}
            renderItem={renderVirtualCard}
            estimateRowHeight={132}
            threshold={60}
            maxHeight={640}
            itemClassName="!border-b-0 pb-2 pt-2"
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {visible.map((item, idx) => (
              <DrawerItemCard
                key={item.id}
                item={item}
                idx={idx}
                onDelete={handleDelete}
              />
            ))}
          </div>
        )}
      </div>
    );
  }
);
