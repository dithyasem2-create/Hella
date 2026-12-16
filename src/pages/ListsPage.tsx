import React, { useMemo, useState } from "react";
import { Check, Plus, Trash2 } from "lucide-react";
import { ListEntry, ListKey } from "../types";
import { ALL_LIST_KEYS, makeId } from "../utils/storage";
import { RansomTitle } from "../components/RansomTitle";
import { WashiCard } from "../components/WashiCard";
import { VirtualList } from "../components/VirtualList";

interface ListsPageProps {
  lists: Record<ListKey, ListEntry[]>;
  onUpdateList: (key: ListKey, items: ListEntry[]) => void;
}

const EMPTY_LIST: ListEntry[] = [];

export const ListsPage: React.FC<ListsPageProps> = React.memo(({ lists, onUpdateList }) => {
  const [activeList, setActiveList] = useState<ListKey>("morning routine");
  const [itemText, setItemText] = useState("");

  const items = lists[activeList] || EMPTY_LIST;
  const doneCount = useMemo(() => items.filter((i) => i.done).length, [items]);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const text = itemText.trim();
    if (!text) return;
    onUpdateList(activeList, [
      ...items,
      { id: makeId("list"), text, done: false },
    ]);
    setItemText("");
  };

  const handleToggle = (id: string) => {
    onUpdateList(
      activeList,
      items.map((item) => (item.id === id ? { ...item, done: !item.done } : item))
    );
  };

  const handleDelete = (id: string) => {
    onUpdateList(
      activeList,
      items.filter((item) => item.id !== id)
    );
  };

  const handleClearDone = () => {
    onUpdateList(
      activeList,
      items.filter((item) => !item.done)
    );
  };

  return (
    <div className="space-y-6">
      <header>
        <RansomTitle text="Lists" />
        <p className="font-hand text-xl text-[var(--text-muted)] mt-1">
          routines, wish lists, and everything in between
        </p>
      </header>

      {/* Scrollable list category tabs */}
      <div
        role="tablist"
        aria-label="List categories"
        className="flex flex-wrap gap-2"
      >
        {ALL_LIST_KEYS.map((key) => {
          const isSelected = activeList === key;
          const count = (lists[key] || []).length;
          return (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => setActiveList(key)}
              style={{
                backgroundColor: isSelected
                  ? "var(--accent-primary)"
                  : "var(--bg-paper)",
                color: isSelected
                  ? "var(--accent-primary-ink)"
                  : "var(--text-primary)",
                borderColor: isSelected
                  ? "var(--accent-primary)"
                  : "var(--border-paper)",
              }}
              className="min-h-[44px] px-3.5 py-2 rounded-md border text-sm font-bold whitespace-nowrap"
            >
              <span>{key}</span>
              {count > 0 && (
                <span className="ml-1.5 opacity-75 tabular-nums">({count})</span>
              )}
            </button>
          );
        })}
      </div>

      <WashiCard
        title={activeList}
        subtitle={`${doneCount} of ${items.length} checked`}
        tapeColor="purple"
        tapeTilt="center"
        headerRight={
          doneCount > 0 ? (
            <button
              type="button"
              onClick={handleClearDone}
              className="min-h-[44px] px-3 py-1.5 text-xs rounded-md border border-[var(--border-paper)] bg-[var(--bg-paper-alt)] hover:opacity-85"
            >
              clear done
            </button>
          ) : undefined
        }
      >
        <form onSubmit={handleAdd} className="flex gap-2 mb-4">
          <input
            type="text"
            value={itemText}
            onChange={(e) => setItemText(e.target.value)}
            placeholder={`add to ${activeList}...`}
            aria-label={`Add item to ${activeList}`}
            className="flex-1 min-w-0 min-h-[44px] px-3 py-2 text-sm rounded-md bg-[var(--input-bg)] border border-[var(--border-paper)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)]/60"
          />
          <button
            type="submit"
            aria-label={`Add to ${activeList}`}
            style={{
              backgroundColor: "var(--accent-primary)",
              color: "var(--accent-primary-ink)",
            }}
            className="min-h-[44px] px-4 py-2 rounded-md font-bold text-sm flex items-center justify-center gap-1 shrink-0 hover:opacity-90"
          >
            <Plus className="w-4 h-4" />
            <span>add</span>
          </button>
        </form>

        {items.length === 0 ? (
          <p className="text-sm text-[var(--text-muted)] py-4">
            nothing on your {activeList} yet.
          </p>
        ) : (
          <VirtualList
            items={items}
            getKey={(item) => item.id}
            estimateRowHeight={60}
            className="divide-y divide-[var(--border-paper)]"
            itemClassName="flex items-center gap-2 py-2"
            renderItem={(item) => (
              <>
                <button
                  type="button"
                  onClick={() => handleToggle(item.id)}
                  aria-label={item.done ? `Uncheck ${item.text}` : `Check ${item.text}`}
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center shrink-0"
                >
                  <span
                    className={`w-5 h-5 rounded border-2 flex items-center justify-center ${
                      item.done
                        ? "bg-[var(--accent-primary)] border-[var(--accent-primary)] text-[var(--accent-primary-ink)]"
                        : "border-[var(--text-muted)]"
                    }`}
                  >
                    {item.done && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                  </span>
                </button>
                <span
                  className={`flex-1 min-w-0 text-sm sm:text-base break-words ${
                    item.done ? "line-through opacity-55" : ""
                  }`}
                >
                  {item.text}
                </span>
                <button
                  type="button"
                  onClick={() => handleDelete(item.id)}
                  aria-label={`Delete ${item.text}`}
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center text-[var(--text-muted)] hover:text-[#ff4fa3] shrink-0"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </>
            )}
          />
        )}
      </WashiCard>
    </div>
  );
});
