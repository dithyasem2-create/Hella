import React, { useState } from "react";
import { ChevronLeft, ChevronRight, Pencil, Plus, Trash2, Check } from "lucide-react";
import { DayData, Habit, MoodValue } from "../types";
import {
  getDaysInMonth2027,
  MONTH_NAMES,
  pad2,
  SHORT_MONTHS,
  YEAR_2027,
} from "../utils/dates";
import { makeId } from "../utils/storage";
import { RansomTitle } from "../components/RansomTitle";
import { WashiCard } from "../components/WashiCard";

interface TrackPageProps {
  habits: Habit[];
  onChangeHabits: (habits: Habit[]) => void;
  days: Record<string, DayData>;
  monthIndex: number;
  onChangeMonth: (monthIndex: number) => void;
  onOpenDay: (dateKey: string) => void;
}

const MOOD_COLORS: Record<MoodValue, { bg: string; label: string }> = {
  great: { bg: "#ff4fa3", label: "great" },
  good: { bg: "#cbb2ff", label: "good" },
  okay: { bg: "#7b3fe4", label: "okay" },
  low: { bg: "#4b1d8f", label: "low" },
  rough: { bg: "#0d0a14", label: "rough" },
};

export const TrackPage: React.FC<TrackPageProps> = ({
  habits,
  onChangeHabits,
  days,
  monthIndex,
  onChangeMonth,
  onOpenDay,
}) => {
  const [newHabitName, setNewHabitName] = useState("");
  const [editingHabitId, setEditingHabitId] = useState<string | null>(null);
  const [editingHabitText, setEditingHabitText] = useState("");

  const daysInMonth = getDaysInMonth2027(monthIndex);

  const handleAddHabit = (e: React.FormEvent) => {
    e.preventDefault();
    const name = newHabitName.trim();
    if (!name) return;
    onChangeHabits([...habits, { id: makeId("habit"), name, checks: {} }]);
    setNewHabitName("");
  };

  const handleDeleteHabit = (id: string) => {
    onChangeHabits(habits.filter((h) => h.id !== id));
  };

  const commitHabitRename = (id: string) => {
    const cleaned = editingHabitText.trim();
    if (cleaned) {
      onChangeHabits(
        habits.map((h) => (h.id === id ? { ...h, name: cleaned } : h))
      );
    }
    setEditingHabitId(null);
  };

  const toggleHabitDay = (habitId: string, dateKey: string) => {
    onChangeHabits(
      habits.map((h) => {
        if (h.id !== habitId) return h;
        const nextChecks = { ...h.checks };
        if (nextChecks[dateKey]) {
          delete nextChecks[dateKey];
        } else {
          nextChecks[dateKey] = true;
        }
        return { ...h, checks: nextChecks };
      })
    );
  };

  return (
    <div className="space-y-6">
      <header>
        <RansomTitle text="Track" />
        <p className="font-hand text-xl text-[var(--text-muted)] mt-1">
          daily habits and your 2027 year in pixels
        </p>
      </header>

      {/* Habit Tracker */}
      <WashiCard
        title="habit tracker"
        subtitle={`${MONTH_NAMES[monthIndex]} 2027`}
        tapeColor="pink"
        tapeTilt="left"
        headerRight={
          <div className="flex items-center gap-1 bg-[var(--bg-paper-alt)] border border-[var(--border-paper)] rounded-md p-0.5">
            <button
              type="button"
              disabled={monthIndex <= 0}
              onClick={() => onChangeMonth(monthIndex - 1)}
              aria-label="Previous month"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded disabled:opacity-35"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="text-xs font-bold px-1.5 whitespace-nowrap">
              {SHORT_MONTHS[monthIndex]}
            </span>
            <button
              type="button"
              disabled={monthIndex >= 11}
              onClick={() => onChangeMonth(monthIndex + 1)}
              aria-label="Next month"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded disabled:opacity-35"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        }
      >
        <form onSubmit={handleAddHabit} className="flex gap-2 mb-4">
          <input
            type="text"
            value={newHabitName}
            onChange={(e) => setNewHabitName(e.target.value)}
            placeholder="add a habit..."
            aria-label="Add a habit"
            className="flex-1 min-w-0 min-h-[44px] px-3 py-2 text-sm rounded-md bg-[var(--input-bg)] border border-[var(--border-paper)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)]/60"
          />
          <button
            type="submit"
            aria-label="Add habit"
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

        {habits.length === 0 ? (
          <p className="text-sm text-[var(--text-muted)] py-3">
            no habits yet. add one above to start tracking dots.
          </p>
        ) : (
          <div className="overflow-x-auto pb-2">
            <div className="min-w-[680px]">
              {/* Day numbers header */}
              <div className="grid grid-cols-[170px_1fr_54px] items-center gap-2 pb-2 border-b border-[var(--border-paper)]">
                <span className="text-xs text-[var(--text-muted)]">habit</span>
                <div
                  className="grid gap-1"
                  style={{
                    gridTemplateColumns: `repeat(${daysInMonth}, minmax(0, 1fr))`,
                  }}
                >
                  {Array.from({ length: daysInMonth }, (_, i) => (
                    <span
                      key={i}
                      className="text-[10px] text-center text-[var(--text-muted)] tabular-nums"
                    >
                      {i + 1}
                    </span>
                  ))}
                </div>
                <span className="text-xs text-right text-[var(--text-muted)]">
                  count
                </span>
              </div>

              {/* Habit rows */}
              <div className="divide-y divide-[var(--border-paper)]">
                {habits.map((habit) => {
                  const monthPrefix = `${YEAR_2027}-${pad2(monthIndex + 1)}-`;
                  const monthCount = Object.keys(habit.checks).filter(
                    (k) => k.startsWith(monthPrefix) && habit.checks[k]
                  ).length;

                  return (
                    <div
                      key={habit.id}
                      className="grid grid-cols-[170px_1fr_54px] items-center gap-2 py-2"
                    >
                      <div className="flex items-center gap-1 min-w-0 pr-1">
                        {editingHabitId === habit.id ? (
                          <form
                            onSubmit={(e) => {
                              e.preventDefault();
                              commitHabitRename(habit.id);
                            }}
                            className="flex items-center gap-1 flex-1 min-w-0"
                          >
                            <input
                              type="text"
                              value={editingHabitText}
                              onChange={(e) => setEditingHabitText(e.target.value)}
                              onBlur={() => commitHabitRename(habit.id)}
                              autoFocus
                              aria-label="Edit habit name"
                              className="w-full px-1.5 py-1 text-xs rounded bg-[var(--input-bg)] border border-[var(--accent-primary)]"
                            />
                            <button
                              type="submit"
                              aria-label="Save habit name"
                              className="p-1 text-[var(--accent-primary)]"
                            >
                              <Check className="w-3.5 h-3.5" />
                            </button>
                          </form>
                        ) : (
                          <>
                            <span
                              title={habit.name}
                              className="text-xs sm:text-sm truncate flex-1"
                            >
                              {habit.name}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingHabitId(habit.id);
                                setEditingHabitText(habit.name);
                              }}
                              aria-label={`Rename habit ${habit.name}`}
                              className="min-h-[44px] min-w-[44px] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] shrink-0"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteHabit(habit.id)}
                              aria-label={`Delete habit ${habit.name}`}
                              className="min-h-[44px] min-w-[44px] flex items-center justify-center text-[var(--text-muted)] hover:text-[#ff4fa3] shrink-0"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      </div>

                      <div
                        className="grid gap-1 items-center"
                        style={{
                          gridTemplateColumns: `repeat(${daysInMonth}, minmax(0, 1fr))`,
                        }}
                      >
                        {Array.from({ length: daysInMonth }, (_, i) => {
                          const dayNum = i + 1;
                          const dateKey = `${monthPrefix}${pad2(dayNum)}`;
                          const checked = Boolean(habit.checks[dateKey]);
                          return (
                            <button
                              key={dateKey}
                              type="button"
                              onClick={() => toggleHabitDay(habit.id, dateKey)}
                              aria-label={`${habit.name} on ${SHORT_MONTHS[monthIndex]} ${dayNum}: ${
                                checked ? "done" : "not done"
                              }`}
                              aria-pressed={checked}
                              className="min-h-[44px] flex items-center justify-center rounded hover:bg-[var(--bg-paper-alt)]"
                            >
                              <span
                                style={{
                                  backgroundColor: checked
                                    ? "var(--accent-primary)"
                                    : "transparent",
                                  borderColor: checked
                                    ? "var(--accent-primary)"
                                    : "var(--border-paper)",
                                }}
                                className="w-3.5 h-3.5 rounded-full border-2 transition-colors"
                              />
                            </button>
                          );
                        })}
                      </div>

                      <span className="text-xs font-bold text-right tabular-nums text-[var(--accent-secondary)]">
                        {monthCount}/{daysInMonth}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </WashiCard>

      {/* Year in Pixels (12 rows x 31 days) */}
      <WashiCard
        title="year in pixels"
        subtitle="mood check-ins across all 12 months · tap any pixel to open that day"
        tapeColor="lavender"
        tapeTilt="right"
      >
        {/* Legend */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 mb-4 text-xs">
          {(Object.keys(MOOD_COLORS) as MoodValue[]).map((m) => (
            <div key={m} className="flex items-center gap-1.5">
              <span
                aria-hidden="true"
                style={{ backgroundColor: MOOD_COLORS[m].bg }}
                className="w-3.5 h-3.5 rounded-[3px] border border-[var(--border-paper)] inline-block"
              />
              <span>{MOOD_COLORS[m].label}</span>
            </div>
          ))}
          <div className="flex items-center gap-1.5 text-[var(--text-muted)]">
            <span
              aria-hidden="true"
              className="w-3.5 h-3.5 rounded-[3px] border border-[var(--border-paper)] inline-block"
            />
            <span>unlogged</span>
          </div>
        </div>

        <div className="overflow-x-auto pb-1">
          <div className="min-w-[540px] space-y-1">
            {/* Column numbers */}
            <div className="grid grid-cols-[42px_repeat(31,minmax(0,1fr))] gap-1 items-center">
              <span />
              {Array.from({ length: 31 }, (_, d) => (
                <span
                  key={d}
                  className="text-[10px] text-center text-[var(--text-muted)] tabular-nums"
                >
                  {d + 1}
                </span>
              ))}
            </div>

            {/* 12 Month rows */}
            {SHORT_MONTHS.map((mName, mIdx) => {
              const dim = getDaysInMonth2027(mIdx);
              return (
                <div
                  key={mName}
                  className="grid grid-cols-[42px_repeat(31,minmax(0,1fr))] gap-1 items-center"
                >
                  <span className="text-xs font-bold text-[var(--text-muted)]">
                    {mName}
                  </span>
                  {Array.from({ length: 31 }, (_, d) => {
                    const dayNum = d + 1;
                    if (dayNum > dim) {
                      return (
                        <div
                          key={`${mIdx}-${dayNum}`}
                          aria-hidden="true"
                          className="h-4 rounded-[2px] opacity-15 bg-[var(--border-paper)]"
                        />
                      );
                    }
                    const dateKey = `${YEAR_2027}-${pad2(mIdx + 1)}-${pad2(dayNum)}`;
                    const mood = days[dateKey]?.checkin?.mood;
                    const bg = mood ? MOOD_COLORS[mood].bg : "transparent";

                    return (
                      <button
                        key={dateKey}
                        type="button"
                        onClick={() => onOpenDay(dateKey)}
                        title={`${mName} ${dayNum}, 2027: ${mood ?? "unlogged"}`}
                        aria-label={`${mName} ${dayNum}, 2027: ${mood ?? "unlogged"}`}
                        style={{
                          backgroundColor: bg,
                          borderColor: "var(--border-paper)",
                        }}
                        className="h-4 w-full rounded-[2px] border hover:scale-125 transition-transform"
                      />
                    );
                  })}
                </div>
              );
            })}
          </div>
        </div>
      </WashiCard>
    </div>
  );
};
