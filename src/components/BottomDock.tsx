import React, { memo, useState } from "react";
import { CalendarDays, LifeBuoy, MessageCircleHeart, Plus } from "lucide-react";

interface BottomDockProps {
  onQuickAddTodo: (text: string) => void;
  onPlanMyWeek: () => void;
  onRescueToday: () => void;
  onOpenChat: () => void;
}

export const BottomDock: React.FC<BottomDockProps> = memo(({
  onQuickAddTodo,
  onPlanMyWeek,
  onRescueToday,
  onOpenChat,
}) => {
  const [text, setText] = useState("");
  const [justAdded, setJustAdded] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = text.trim();
    if (!cleaned) return;
    onQuickAddTodo(cleaned);
    setText("");
    setJustAdded(true);
    setTimeout(() => setJustAdded(false), 1400);
  };

  return (
    <div
      style={{
        paddingBottom: "max(0.5rem, env(safe-area-inset-bottom))",
        paddingLeft: "max(0.75rem, env(safe-area-inset-left))",
        paddingRight: "max(0.75rem, env(safe-area-inset-right))",
      }}
      className="sticky bottom-0 z-30 bg-[var(--bg-binder)]/95 backdrop-blur-sm border-t border-[var(--border-paper)] sm:px-6 pt-2"
    >
      <div className="max-w-5xl mx-auto flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
        <form onSubmit={handleSubmit} className="flex items-center gap-1.5 flex-1 min-w-0">
          <input
            type="text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={justAdded ? "added to today!" : "quick-add today's to-do..."}
            aria-label="Quick-add today's to-do"
            className="flex-1 min-w-0 min-h-[44px] px-3 py-1.5 text-sm rounded-md bg-[var(--input-bg)] border border-[var(--border-paper)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)]/65"
          />
          <button
            type="submit"
            aria-label="Quick-add to-do"
            style={{
              backgroundColor: "var(--accent-primary)",
              color: "var(--accent-primary-ink)",
            }}
            className="min-h-[44px] min-w-[44px] px-3 rounded-md font-bold text-xs flex items-center justify-center gap-1 shrink-0 hover:opacity-90"
          >
            <Plus className="w-4 h-4" />
            <span className="hidden xs:inline">add</span>
          </button>
        </form>

        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          <button
            type="button"
            onClick={onPlanMyWeek}
            className="min-h-[44px] px-3 py-1.5 rounded-md border border-[var(--border-paper)] bg-[var(--bg-paper)] text-xs font-bold whitespace-nowrap shrink-0 flex items-center gap-1.5 hover:bg-[var(--bg-paper-alt)]"
          >
            <CalendarDays className="w-3.5 h-3.5 text-[var(--accent-secondary)]" />
            <span>plan my week</span>
          </button>
          <button
            type="button"
            onClick={onRescueToday}
            className="min-h-[44px] px-3 py-1.5 rounded-md border border-[var(--border-paper)] bg-[var(--bg-paper)] text-xs font-bold whitespace-nowrap shrink-0 flex items-center gap-1.5 hover:bg-[var(--bg-paper-alt)]"
          >
            <LifeBuoy className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
            <span>rescue today</span>
          </button>
          <button
            type="button"
            onClick={onOpenChat}
            style={{
              backgroundColor: "var(--accent-secondary)",
              color: "var(--accent-secondary-ink)",
            }}
            className="min-h-[44px] px-3 py-1.5 rounded-md text-xs font-bold whitespace-nowrap shrink-0 flex items-center gap-1.5 hover:opacity-90"
          >
            <MessageCircleHeart className="w-3.5 h-3.5" />
            <span>ask my planner</span>
          </button>
        </div>
      </div>
    </div>
  );
});
