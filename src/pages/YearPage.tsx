import React, { useMemo, useState } from "react";
import { Check, Plus, Trash2 } from "lucide-react";
import { YearGoal } from "../types";
import { formatReadableDate, getWindowEndDate } from "../utils/dates";
import { makeId } from "../utils/storage";
import { RansomTitle } from "../components/RansomTitle";
import { WashiCard } from "../components/WashiCard";
import { VirtualList } from "../components/VirtualList";

interface YearPageProps {
  startDate: string;
  yearLabel: string;
  goals: YearGoal[];
  onChangeGoals: (goals: YearGoal[]) => void;
}

export const YearPage: React.FC<YearPageProps> = React.memo(({
  startDate,
  yearLabel,
  goals,
  onChangeGoals,
}) => {
  const [goalText, setGoalText] = useState("");

  const doneCount = useMemo(() => goals.filter((g) => g.done).length, [goals]);
  const endDate = useMemo(() => getWindowEndDate(startDate), [startDate]);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const text = goalText.trim();
    if (!text) return;
    onChangeGoals([...goals, { id: makeId("goal"), text, done: false }]);
    setGoalText("");
  };

  const handleToggle = (id: string) => {
    onChangeGoals(
      goals.map((g) => (g.id === id ? { ...g, done: !g.done } : g))
    );
  };

  const handleDelete = (id: string) => {
    onChangeGoals(goals.filter((g) => g.id !== id));
  };

  return (
    <div className="space-y-6">
      <header>
        <RansomTitle text={`Year ${yearLabel}`} />
        <p className="font-hand text-xl text-[var(--text-muted)] mt-1">
          {formatReadableDate(startDate)} – {formatReadableDate(endDate)} · big dreams, gentle milestones, and things you want to make happen
        </p>
      </header>

      <WashiCard
        title={`${yearLabel} goals`}
        subtitle={`${doneCount} of ${goals.length} completed`}
        tapeColor="pink"
        tapeTilt="left"
      >
        <form onSubmit={handleAdd} className="flex gap-2 mb-4">
          <input
            type="text"
            value={goalText}
            onChange={(e) => setGoalText(e.target.value)}
            placeholder={`add a ${yearLabel} goal...`}
            aria-label={`Add a ${yearLabel} goal`}
            className="flex-1 min-w-0 min-h-[44px] px-3 py-2 text-sm rounded-md bg-[var(--input-bg)] border border-[var(--border-paper)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)]/60"
          />
          <button
            type="submit"
            aria-label="Add goal"
            style={{
              backgroundColor: "var(--accent-primary)",
              color: "var(--accent-primary-ink)",
            }}
            className="min-h-[44px] px-4 py-2 rounded-md font-bold text-sm flex items-center justify-center gap-1.5 shrink-0 hover:opacity-90"
          >
            <Plus className="w-4 h-4" />
            <span>add</span>
          </button>
        </form>

        {goals.length === 0 ? (
          <p className="text-sm text-[var(--text-muted)] py-4">
            no {yearLabel} goals added yet. add your first goal above.
          </p>
        ) : (
          <VirtualList
            items={goals}
            getKey={(g) => g.id}
            estimateRowHeight={64}
            className="divide-y divide-[var(--border-paper)]"
            itemClassName="flex items-center gap-2 py-2.5"
            renderItem={(goal) => (
              <>
                <button
                  type="button"
                  onClick={() => handleToggle(goal.id)}
                  aria-label={goal.done ? `Uncheck ${goal.text}` : `Check ${goal.text}`}
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center shrink-0"
                >
                  <span
                    className={`w-5 h-5 rounded border-2 flex items-center justify-center ${
                      goal.done
                        ? "bg-[var(--accent-primary)] border-[var(--accent-primary)] text-[var(--accent-primary-ink)]"
                        : "border-[var(--text-muted)]"
                    }`}
                  >
                    {goal.done && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                  </span>
                </button>
                <span
                  className={`flex-1 min-w-0 text-sm sm:text-base break-words ${
                    goal.done ? "line-through opacity-55" : ""
                  }`}
                >
                  {goal.text}
                </span>
                <button
                  type="button"
                  onClick={() => handleDelete(goal.id)}
                  aria-label={`Delete goal ${goal.text}`}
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
