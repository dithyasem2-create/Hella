import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Pencil, Plus, Trash2, Check } from "lucide-react";
import { DayData, Habit, MoodValue } from "../types";
import { getTodayDateKey, pad2, WindowMonth } from "../utils/dates";
import { makeId } from "../utils/storage";
import { RansomTitle } from "../components/RansomTitle";
import { WashiCard } from "../components/WashiCard";

interface TrackPageProps {
  yearLabel: string;
  windowMonths: WindowMonth[];
  habits: Habit[];
  onChangeHabits: (habits: Habit[]) => void;
  days: Record<string, DayData>;
  monthKey: string;
  onChangeMonthKey: (monthKey: string) => void;
  onOpenDay: (dateKey: string) => void;
}

const MOOD_COLORS: Record<MoodValue, { bg: string; label: string }> = {
  great: { bg: "#ff4fa3", label: "great" },
  good: { bg: "#cbb2ff", label: "good" },
  okay: { bg: "#7b3fe4", label: "okay" },
  low: { bg: "#4b1d8f", label: "low" },
  rough: { bg: "#0d0a14", label: "rough" },
};

const MOOD_KEYS = Object.keys(MOOD_COLORS) as MoodValue[];
const DAY_COLUMNS = Array.from({ length: 31 }, (_, i) => i + 1);

interface HabitBlockProps {
  habit: Habit;
  activeMonth: WindowMonth;
  calendarDays: number[];
  todayKey: string;
  isEditing: boolean;
  editingText: string;
  onChangeEditingText: (text: string) => void;
  onStartEdit: (habit: Habit) => void;
  onCommitEdit: (id: string) => void;
  onCancelEdit: () => void;
  onDelete: (id: string) => void;
  onToggleDay: (habitId: string, dateKey: string) => void;
}

const HabitBlock: React.FC<HabitBlockProps> = memo(
  ({
    habit,
    activeMonth,
    calendarDays,
    todayKey,
    isEditing,
    editingText,
    onChangeEditingText,
    onStartEdit,
    onCommitEdit,
    onCancelEdit,
    onDelete,
    onToggleDay,
  }) => {
    const scrollRef = useRef<HTMLDivElement | null>(null);
    const todayBtnRef = useRef<HTMLButtonElement | null>(null);
    const firstInWindowRef = useRef<HTMLButtonElement | null>(null);

    const monthPrefix = `${activeMonth.key}-`;
    const isTodayMonth = todayKey.startsWith(monthPrefix);

    const monthCount = useMemo(() => {
      let count = 0;
      for (
        let d = activeMonth.firstDayInWindow;
        d <= activeMonth.lastDayInWindow;
        d += 1
      ) {
        if (habit.checks[`${monthPrefix}${pad2(d)}`]) count += 1;
      }
      return count;
    }, [
      habit.checks,
      monthPrefix,
      activeMonth.firstDayInWindow,
      activeMonth.lastDayInWindow,
    ]);

    // Auto-scroll horizontally to today (or the first in-window day) without moving vertical page scroll
    useEffect(() => {
      const container = scrollRef.current;
      if (!container) return;
      const maxScroll = Math.max(0, container.scrollWidth - container.clientWidth);
      if (maxScroll === 0) {
        container.scrollLeft = 0;
        return;
      }
      if (isTodayMonth && todayBtnRef.current) {
        const el = todayBtnRef.current;
        const target = el.offsetLeft - (container.clientWidth - el.offsetWidth) / 2;
        container.scrollLeft = Math.max(0, Math.min(target, maxScroll));
      } else if (activeMonth.firstDayInWindow > 1 && firstInWindowRef.current) {
        const el = firstInWindowRef.current;
        container.scrollLeft = Math.max(0, Math.min(el.offsetLeft - 8, maxScroll));
      } else {
        container.scrollLeft = 0;
      }
    }, [activeMonth.key, activeMonth.firstDayInWindow, isTodayMonth, todayKey]);

    return (
      <div
        data-testid="habit-block"
        className="rounded-lg bg-[var(--bg-paper-alt)] border border-[var(--border-paper)] p-3 space-y-2.5"
      >
        {/* Top row: full wrapping habit name on left, >=44px edit/delete buttons on right */}
        <div className="flex items-start justify-between gap-2">
          {isEditing ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                onCommitEdit(habit.id);
              }}
              className="flex items-center gap-1.5 flex-1 min-w-0"
            >
              <input
                type="text"
                value={editingText}
                onChange={(e) => onChangeEditingText(e.target.value)}
                onBlur={() => onCommitEdit(habit.id)}
                onKeyDown={(e) => {
                  if (e.key === "Escape") {
                    e.preventDefault();
                    onCancelEdit();
                  }
                }}
                autoFocus
                aria-label="Edit habit name"
                className="flex-1 min-w-0 min-h-[44px] px-3 py-2 text-sm rounded-md bg-[var(--input-bg)] border border-[var(--accent-primary)] text-[var(--text-primary)]"
              />
              <button
                type="submit"
                onMouseDown={(e) => e.preventDefault()}
                aria-label="Save habit name"
                style={{
                  backgroundColor: "var(--accent-primary)",
                  color: "var(--accent-primary-ink)",
                }}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-md shrink-0"
              >
                <Check className="w-4 h-4" />
              </button>
            </form>
          ) : (
            <>
              <div className="flex-1 min-w-0 pt-1">
                <p
                  data-testid="habit-name"
                  className="text-sm sm:text-base font-bold leading-snug text-[var(--text-primary)] whitespace-normal break-words [overflow-wrap:anywhere]"
                >
                  {habit.name}
                </p>
                <p className="text-xs font-bold tabular-nums text-[var(--text-muted)] mt-0.5">
                  {monthCount}/{activeMonth.windowDayCount} done
                </p>
              </div>
              <div className="flex items-center gap-0.5 shrink-0">
                <button
                  type="button"
                  onClick={() => onStartEdit(habit)}
                  aria-label={`Rename habit ${habit.name}`}
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-paper)] shrink-0"
                >
                  <Pencil className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onDelete(habit.id)}
                  aria-label={`Delete habit ${habit.name}`}
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-md text-[var(--text-muted)] hover:text-[#ff4fa3] hover:bg-[var(--bg-paper)] shrink-0"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </>
          )}
        </div>

        {/* Scrollable row of day circles with day numbers directly above each circle */}
        <div
          ref={scrollRef}
          data-track-scroll=""
          data-testid="habit-days-row"
          className="relative flex items-center gap-1 overflow-x-auto no-scrollbar py-1 px-0.5"
        >
          {calendarDays.map((dayNum) => {
            const dateKey = `${monthPrefix}${pad2(dayNum)}`;
            const inWindow =
              dayNum >= activeMonth.firstDayInWindow &&
              dayNum <= activeMonth.lastDayInWindow;
            const checked = inWindow && Boolean(habit.checks[dateKey]);
            const isToday = inWindow && dateKey === todayKey;
            const isFirstInWindow = dayNum === activeMonth.firstDayInWindow;

            return (
              <button
                key={dateKey}
                ref={
                  isToday
                    ? todayBtnRef
                    : isFirstInWindow
                      ? firstInWindowRef
                      : undefined
                }
                type="button"
                disabled={!inWindow}
                data-date={dateKey}
                data-today={isToday ? "true" : undefined}
                aria-current={isToday ? "date" : undefined}
                aria-pressed={inWindow ? checked : undefined}
                aria-label={`${habit.name} on ${activeMonth.shortName} ${dayNum}, ${activeMonth.year}${
                  isToday ? ", today" : ""
                }: ${
                  !inWindow ? "outside planner window" : checked ? "done" : "not done"
                }`}
                onClick={() => inWindow && onToggleDay(habit.id, dateKey)}
                style={
                  isToday
                    ? {
                        borderColor: "var(--accent-primary)",
                        backgroundColor: "var(--bg-paper)",
                      }
                    : undefined
                }
                className={`min-w-[44px] min-h-[50px] flex flex-col items-center justify-center gap-1 rounded-lg border shrink-0 transition-opacity ${
                  !inWindow
                    ? "opacity-30 cursor-not-allowed border-transparent"
                    : isToday
                      ? "border-2 shadow-sm"
                      : "border-transparent hover:bg-[var(--bg-paper)]"
                }`}
              >
                <span
                  aria-hidden="true"
                  style={
                    isToday
                      ? {
                          backgroundColor: "var(--accent-primary)",
                          color: "var(--accent-primary-ink)",
                        }
                      : undefined
                  }
                  className={`text-[11px] font-bold leading-none tabular-nums ${
                    isToday
                      ? "px-1.5 py-0.5 rounded-[3px]"
                      : "text-[var(--text-muted)]"
                  }`}
                >
                  {dayNum}
                </span>
                <span
                  aria-hidden="true"
                  style={
                    !inWindow
                      ? {
                          borderColor: "var(--border-paper)",
                          backgroundColor: "transparent",
                        }
                      : checked
                        ? {
                            backgroundColor: "var(--accent-primary)",
                            borderColor: "var(--accent-primary)",
                            color: "var(--accent-primary-ink)",
                          }
                        : {
                            backgroundColor: "transparent",
                            borderColor: isToday
                              ? "var(--accent-primary)"
                              : "var(--border-paper)",
                          }
                  }
                  className={`w-6 h-6 rounded-full border-2 flex items-center justify-center ${
                    !inWindow ? "border-dashed" : ""
                  }`}
                >
                  {checked && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    );
  }
);

interface HabitTrackerCardProps {
  windowMonths: WindowMonth[];
  habits: Habit[];
  onChangeHabits: (habits: Habit[]) => void;
  monthKey: string;
  onChangeMonthKey: (monthKey: string) => void;
}

const HabitTrackerCard: React.FC<HabitTrackerCardProps> = memo(
  ({ windowMonths, habits, onChangeHabits, monthKey, onChangeMonthKey }) => {
    const [newHabitName, setNewHabitName] = useState("");
    const [editingHabitId, setEditingHabitId] = useState<string | null>(null);
    const [editingHabitText, setEditingHabitText] = useState("");
    const [todayKey, setTodayKey] = useState<string>(() => getTodayDateKey());

    const habitsRef = useRef(habits);
    habitsRef.current = habits;
    const editingTextRef = useRef(editingHabitText);
    editingTextRef.current = editingHabitText;

    useEffect(() => {
      const refreshToday = () => {
        const next = getTodayDateKey();
        setTodayKey((prev) => (prev === next ? prev : next));
      };
      const onVis = () => {
        if (document.visibilityState === "visible") refreshToday();
      };
      document.addEventListener("visibilitychange", onVis, { passive: true });
      window.addEventListener("focus", refreshToday, { passive: true });
      return () => {
        document.removeEventListener("visibilitychange", onVis);
        window.removeEventListener("focus", refreshToday);
      };
    }, []);

    const currentIdx = Math.max(
      0,
      windowMonths.findIndex((m) => m.key === monthKey)
    );
    const activeMonth = windowMonths[currentIdx] ?? windowMonths[0];

    const calendarDays = useMemo(
      () =>
        Array.from(
          { length: activeMonth.daysInCalendarMonth },
          (_, i) => i + 1
        ),
      [activeMonth.daysInCalendarMonth]
    );

    const isPartialMonth =
      activeMonth.firstDayInWindow > 1 ||
      activeMonth.lastDayInWindow < activeMonth.daysInCalendarMonth;

    const handleAddHabit = (e: React.FormEvent) => {
      e.preventDefault();
      const name = newHabitName.trim();
      if (!name) return;
      onChangeHabits([
        ...habitsRef.current,
        { id: makeId("habit"), name, checks: {} },
      ]);
      setNewHabitName("");
    };

    const handleDeleteHabit = useCallback(
      (id: string) => {
        onChangeHabits(habitsRef.current.filter((h) => h.id !== id));
      },
      [onChangeHabits]
    );

    const handleStartEdit = useCallback((habit: Habit) => {
      setEditingHabitId(habit.id);
      setEditingHabitText(habit.name);
    }, []);

    const handleCancelEdit = useCallback(() => {
      setEditingHabitId(null);
    }, []);

    const commitHabitRename = useCallback(
      (id: string) => {
        const cleaned = editingTextRef.current.trim();
        if (cleaned) {
          onChangeHabits(
            habitsRef.current.map((h) =>
              h.id === id ? { ...h, name: cleaned } : h
            )
          );
        }
        setEditingHabitId(null);
      },
      [onChangeHabits]
    );

    const toggleHabitDay = useCallback(
      (habitId: string, dateKey: string) => {
        onChangeHabits(
          habitsRef.current.map((h) => {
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
      },
      [onChangeHabits]
    );

    return (
      <WashiCard
        title="habit tracker"
        subtitle={`${activeMonth.name} ${activeMonth.year}${
          isPartialMonth
            ? ` (${activeMonth.shortName} ${activeMonth.firstDayInWindow}–${activeMonth.lastDayInWindow})`
            : ""
        }`}
        tapeColor="pink"
        tapeTilt="left"
        headerRight={
          <div className="flex items-center gap-0.5 sm:gap-1 bg-[var(--bg-paper-alt)] border border-[var(--border-paper)] rounded-md p-0.5">
            <button
              type="button"
              disabled={currentIdx <= 0}
              onClick={() => onChangeMonthKey(windowMonths[currentIdx - 1].key)}
              aria-label="Previous month"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded disabled:opacity-35"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="text-xs font-bold px-1 sm:px-1.5 whitespace-nowrap tabular-nums">
              {activeMonth.shortLabel}
            </span>
            <button
              type="button"
              disabled={currentIdx >= windowMonths.length - 1}
              onClick={() => onChangeMonthKey(windowMonths[currentIdx + 1].key)}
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
          <div className="space-y-3">
            {habits.map((habit) => {
              const isEditing = editingHabitId === habit.id;
              return (
                <HabitBlock
                  key={habit.id}
                  habit={habit}
                  activeMonth={activeMonth}
                  calendarDays={calendarDays}
                  todayKey={todayKey}
                  isEditing={isEditing}
                  editingText={isEditing ? editingHabitText : ""}
                  onChangeEditingText={setEditingHabitText}
                  onStartEdit={handleStartEdit}
                  onCommitEdit={commitHabitRename}
                  onCancelEdit={handleCancelEdit}
                  onDelete={handleDeleteHabit}
                  onToggleDay={toggleHabitDay}
                />
              );
            })}
          </div>
        )}
      </WashiCard>
    );
  }
);

interface YearInPixelsCardProps {
  yearLabel: string;
  windowMonths: WindowMonth[];
  days: Record<string, DayData>;
  onOpenDay: (dateKey: string) => void;
}

const YearInPixelsCard: React.FC<YearInPixelsCardProps> = memo(
  ({ yearLabel, windowMonths, days, onOpenDay }) => {
    const crossesYear =
      windowMonths[0]?.year !== windowMonths[windowMonths.length - 1]?.year;

    const rowGridStyle = useMemo(
      () => ({
        gridTemplateColumns: `${crossesYear ? "76px" : "48px"} repeat(31, minmax(0, 1fr))`,
      }),
      [crossesYear]
    );

    return (
      <WashiCard
        title="year in pixels"
        subtitle={`mood check-ins across your ${yearLabel} 365-day year · tap any pixel to open that day`}
        tapeColor="lavender"
        tapeTilt="right"
      >
        {/* Legend */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 mb-4 text-xs">
          {MOOD_KEYS.map((m) => (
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

        <div data-track-scroll="" className="overflow-x-auto pb-1">
          <div className="min-w-[660px] space-y-1">
            {/* Column numbers */}
            <div className="grid gap-1 items-center" style={rowGridStyle}>
              <span />
              {DAY_COLUMNS.map((dayNum) => (
                <span
                  key={dayNum}
                  className="text-[10px] text-center text-[var(--text-muted)] tabular-nums"
                >
                  {dayNum}
                </span>
              ))}
            </div>

            {/* Month rows following the 365-day window */}
            {windowMonths.map((wm) => (
              <div key={wm.key} className="grid gap-1 items-center" style={rowGridStyle}>
                <span
                  data-testid="pixel-month-label"
                  className="text-xs font-bold text-[var(--text-muted)] pr-2 tabular-nums whitespace-nowrap"
                >
                  {wm.shortLabel}
                </span>
                {DAY_COLUMNS.map((dayNum) => {
                  if (
                    dayNum < wm.firstDayInWindow ||
                    dayNum > wm.lastDayInWindow ||
                    dayNum > wm.daysInCalendarMonth
                  ) {
                    return (
                      <div
                        key={`${wm.key}-${dayNum}`}
                        aria-hidden="true"
                        className="h-4 rounded-[2px] opacity-15 bg-[var(--border-paper)]"
                      />
                    );
                  }
                  const dateKey = `${wm.key}-${pad2(dayNum)}`;
                  const mood = days[dateKey]?.checkin?.mood;
                  const bg = mood ? MOOD_COLORS[mood].bg : "transparent";

                  return (
                    <button
                      key={dateKey}
                      type="button"
                      onClick={() => onOpenDay(dateKey)}
                      title={`${wm.shortName} ${dayNum}, ${wm.year}: ${mood ?? "unlogged"}`}
                      aria-label={`${wm.shortName} ${dayNum}, ${wm.year}: ${mood ?? "unlogged"}`}
                      style={{
                        backgroundColor: bg,
                        borderColor: "var(--border-paper)",
                      }}
                      className="h-4 w-full rounded-[2px] border hover:scale-125 transition-transform"
                    />
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </WashiCard>
    );
  }
);

export const TrackPage: React.FC<TrackPageProps> = memo(
  ({
    yearLabel,
    windowMonths,
    habits,
    onChangeHabits,
    days,
    monthKey,
    onChangeMonthKey,
    onOpenDay,
  }) => {
    return (
      <div className="space-y-6">
        <header>
          <RansomTitle text="Track" />
          <p className="font-hand text-xl text-[var(--text-muted)] mt-1">
            daily habits and your {yearLabel} year in pixels
          </p>
        </header>

        <HabitTrackerCard
          windowMonths={windowMonths}
          habits={habits}
          onChangeHabits={onChangeHabits}
          monthKey={monthKey}
          onChangeMonthKey={onChangeMonthKey}
        />

        <YearInPixelsCard
          yearLabel={yearLabel}
          windowMonths={windowMonths}
          days={days}
          onOpenDay={onOpenDay}
        />
      </div>
    );
  }
);
