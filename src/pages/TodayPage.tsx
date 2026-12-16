import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Droplets,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import { DayData, MoodValue, PlanItem, TodoItem } from "../types";
import {
  formatReadableDate,
  getCalendarDayOfYear,
  getMsUntilNextHour,
  getTimeGreeting,
  getWeekdayName,
  getWindowEndDate,
  shiftDateInWindow,
} from "../utils/dates";
import { makeId } from "../utils/storage";
import { RansomTitle } from "../components/RansomTitle";
import { WashiCard } from "../components/WashiCard";
import { VirtualList } from "../components/VirtualList";

interface TodayPageProps {
  startDate: string;
  selectedDate: string;
  onChangeDate: (dateKey: string) => void;
  userName: string;
  onChangeUserName: (name: string) => void;
  dayData: DayData;
  onUpdateDay: (dateKey: string, updater: (prev: DayData) => DayData) => void;
  highlightedTodoId?: string | null;
}

const MOOD_OPTIONS: Array<{ value: MoodValue; label: string; glyph: string }> = [
  { value: "great", label: "great", glyph: "★" },
  { value: "good", label: "good", glyph: "☺" },
  { value: "okay", label: "okay", glyph: "—" },
  { value: "low", label: "low", glyph: "☁" },
  { value: "rough", label: "rough", glyph: "⚡" },
];

const INPUT_DEBOUNCE_MS = 180;

/**
 * Computes the greeting strictly from the device's live local clock.
 * Never persisted in localStorage or global planner state; updates on
 * mount, visibilitychange (visible), focus, pageshow, and each hour boundary.
 */
const GreetingLine: React.FC<{
  userName: string;
  onChangeUserName: (name: string) => void;
}> = memo(({ userName, onChangeUserName }) => {
  const [greeting, setGreeting] = useState<string>(() => getTimeGreeting());
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState(userName);

  useEffect(() => {
    let timerId: number | null = null;

    const refreshGreeting = () => {
      const next = getTimeGreeting(new Date());
      setGreeting((prev) => (prev === next ? prev : next));
    };

    const scheduleNextHour = () => {
      if (timerId !== null) window.clearTimeout(timerId);
      timerId = window.setTimeout(() => {
        refreshGreeting();
        scheduleNextHour();
      }, getMsUntilNextHour(new Date()));
    };

    const handleResume = () => {
      if (document.visibilityState === "hidden") return;
      refreshGreeting();
      scheduleNextHour();
    };

    refreshGreeting();
    scheduleNextHour();

    document.addEventListener("visibilitychange", handleResume, { passive: true });
    window.addEventListener("focus", handleResume, { passive: true });
    window.addEventListener("pageshow", handleResume, { passive: true });

    return () => {
      if (timerId !== null) window.clearTimeout(timerId);
      document.removeEventListener("visibilitychange", handleResume);
      window.removeEventListener("focus", handleResume);
      window.removeEventListener("pageshow", handleResume);
    };
  }, []);

  const commitName = () => {
    const cleaned = nameDraft.trim() || "friend";
    if (cleaned !== userName) {
      onChangeUserName(cleaned);
    }
    setNameDraft(cleaned);
    setEditingName(false);
  };

  return (
    <div className="flex flex-wrap items-center gap-2 font-hand text-2xl sm:text-3xl text-[var(--text-primary)]">
      <span>{greeting},</span>
      {editingName ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            commitName();
          }}
          className="inline-flex items-center gap-2"
        >
          <input
            type="text"
            value={nameDraft}
            onChange={(e) => setNameDraft(e.target.value)}
            onBlur={commitName}
            autoFocus
            aria-label="Your name"
            maxLength={28}
            className="font-hand text-2xl sm:text-3xl bg-[var(--input-bg)] text-[var(--text-primary)] border border-[var(--accent-primary)] rounded-md px-2.5 py-0.5 w-40 sm:w-48"
          />
        </form>
      ) : (
        <button
          type="button"
          onClick={() => {
            setNameDraft(userName);
            setEditingName(true);
          }}
          aria-label={`${userName} — edit name`}
          className="inline-flex items-center gap-1.5 underline decoration-wavy decoration-[var(--accent-primary)] underline-offset-4 hover:opacity-85 min-h-[44px] px-1"
        >
          <span>{userName}</span>
          <Pencil className="w-4 h-4 text-[var(--text-muted)]" />
        </button>
      )}
    </div>
  );
});

const PlansCard: React.FC<{
  selectedDate: string;
  readableDate: string;
  plans: PlanItem[];
  onAdd: (text: string, time: string) => void;
  onToggle: (id: string) => void;
  onDelete: (id: string) => void;
}> = memo(({ readableDate, plans, onAdd, onToggle, onDelete }) => {
  const [planText, setPlanText] = useState("");
  const [planTime, setPlanTime] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const text = planText.trim();
    if (!text) return;
    onAdd(text, planTime.trim());
    setPlanText("");
    setPlanTime("");
  };

  return (
    <WashiCard
      title="today's calendar"
      subtitle="plans & appointments"
      tapeColor="purple"
      tapeTilt="left"
    >
      <form onSubmit={handleSubmit} className="flex flex-wrap sm:flex-nowrap gap-2 mb-4">
        <input
          type="text"
          value={planTime}
          onChange={(e) => setPlanTime(e.target.value)}
          placeholder="time"
          aria-label="Plan time (optional)"
          className="w-20 sm:w-24 min-h-[44px] px-2.5 py-2 text-sm rounded-md bg-[var(--input-bg)] border border-[var(--border-paper)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)]/60"
        />
        <input
          type="text"
          value={planText}
          onChange={(e) => setPlanText(e.target.value)}
          placeholder="add a plan..."
          aria-label="Add a plan"
          className="flex-1 min-w-[140px] min-h-[44px] px-3 py-2 text-sm rounded-md bg-[var(--input-bg)] border border-[var(--border-paper)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)]/60"
        />
        <button
          type="submit"
          aria-label="Add plan"
          style={{
            backgroundColor: "var(--accent-primary)",
            color: "var(--accent-primary-ink)",
          }}
          className="min-h-[44px] min-w-[44px] px-3.5 py-2 rounded-md font-bold text-sm flex items-center justify-center gap-1 shrink-0 hover:opacity-90 transition-opacity"
        >
          <Plus className="w-4 h-4" />
          <span>add</span>
        </button>
      </form>

      {plans.length === 0 ? (
        <p className="text-sm text-[var(--text-muted)] py-3">
          no plans yet for {readableDate}. keep it spacious or jot one down.
        </p>
      ) : (
        <VirtualList
          items={plans}
          getKey={(p) => p.id}
          estimateRowHeight={60}
          className="divide-y divide-[var(--border-paper)]"
          itemClassName="flex items-center gap-2 py-2"
          renderItem={(plan) => (
            <>
              <button
                type="button"
                onClick={() => onToggle(plan.id)}
                aria-label={plan.done ? `Uncheck ${plan.text}` : `Check ${plan.text}`}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center shrink-0"
              >
                <span
                  className={`w-5 h-5 rounded border-2 flex items-center justify-center ${
                    plan.done
                      ? "bg-[var(--accent-primary)] border-[var(--accent-primary)] text-[var(--accent-primary-ink)]"
                      : "border-[var(--text-muted)]"
                  }`}
                >
                  {plan.done && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                </span>
              </button>
              <div className="flex-1 min-w-0">
                <span
                  className={`text-sm break-words ${
                    plan.done ? "line-through opacity-55" : ""
                  }`}
                >
                  {plan.time && (
                    <span className="font-bold text-[var(--accent-secondary)] mr-2 tabular-nums">
                      {plan.time}
                    </span>
                  )}
                  {plan.text}
                </span>
              </div>
              <button
                type="button"
                onClick={() => onDelete(plan.id)}
                aria-label={`Delete plan ${plan.text}`}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center text-[var(--text-muted)] hover:text-[#ff4fa3] shrink-0"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </>
          )}
        />
      )}
    </WashiCard>
  );
});

const MoveRow: React.FC<{
  dateKey: string;
  index: number;
  text: string;
  done: boolean;
  onToggle: (index: number) => void;
  onCommitText: (dateKey: string, index: number, text: string) => void;
}> = memo(({ dateKey, index, text, done, onToggle, onCommitText }) => {
  const [draft, setDraft] = useState(text);
  const metaRef = useRef({ dateKey, text, draft: text });
  const timerRef = useRef<number | null>(null);

  const flush = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (metaRef.current.draft !== metaRef.current.text) {
      metaRef.current.text = metaRef.current.draft;
      onCommitText(metaRef.current.dateKey, index, metaRef.current.draft);
    }
  }, [index, onCommitText]);

  // Flush prior date before syncing when switching days or receiving external update
  useEffect(() => {
    if (metaRef.current.dateKey !== dateKey) {
      flush();
      metaRef.current = { dateKey, text, draft: text };
      setDraft(text);
    } else if (text !== metaRef.current.text && timerRef.current === null) {
      metaRef.current.text = text;
      metaRef.current.draft = text;
      setDraft(text);
    }
  }, [dateKey, text, flush]);

  useEffect(() => {
    return () => flush();
  }, [flush]);

  const handleChange = (val: string) => {
    setDraft(val);
    metaRef.current.draft = val;
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      if (metaRef.current.draft !== metaRef.current.text) {
        metaRef.current.text = metaRef.current.draft;
        onCommitText(metaRef.current.dateKey, index, metaRef.current.draft);
      }
    }, INPUT_DEBOUNCE_MS);
  };

  return (
    <div className="flex items-center gap-2 border-b border-[#0d0a14]/25 pb-1">
      <button
        type="button"
        onClick={() => onToggle(index)}
        aria-label={`Mark move ${index + 1} ${done ? "incomplete" : "complete"}`}
        className="min-h-[44px] min-w-[44px] flex items-center justify-center shrink-0"
      >
        <span
          className={`w-6 h-6 rounded-sm border-2 border-[#0d0a14] flex items-center justify-center ${
            done ? "bg-[#0d0a14] text-[#ff4fa3]" : "bg-[#fff7fc]/75"
          }`}
        >
          {done && <Check className="w-4 h-4 stroke-[3]" />}
        </span>
      </button>
      <input
        type="text"
        value={draft}
        onChange={(e) => handleChange(e.target.value)}
        onBlur={flush}
        placeholder={`move #${index + 1}...`}
        aria-label={`Move ${index + 1}`}
        className={`flex-1 min-w-0 min-h-[44px] bg-transparent text-sm sm:text-base text-[#0d0a14] placeholder:text-[#0d0a14]/55 focus:outline-none ${
          done ? "line-through opacity-65" : ""
        }`}
      />
    </div>
  );
});

const MovesCard: React.FC<{
  dateKey: string;
  moves: DayData["moves"];
  onToggle: (index: number) => void;
  onCommitText: (dateKey: string, index: number, text: string) => void;
}> = memo(({ dateKey, moves, onToggle, onCommitText }) => (
  <section
    aria-label="Your 3 moves"
    className="sticky-note-pink relative rounded-sm pt-5 pb-6 px-5 mt-3 -rotate-[0.6deg]"
  >
    <div
      aria-hidden="true"
      className="washi-tape absolute -top-3 left-1/2 -translate-x-1/2 w-24 h-5 bg-[#4b1d8f]/85 rotate-1 pointer-events-none"
    />
    <h2 className="font-hand text-3xl font-bold text-[#0d0a14] leading-tight">
      your 3 moves
    </h2>
    <p className="text-xs text-[#0d0a14]/80 mb-3">
      if nothing else happens today, pick three things that matter.
    </p>

    <div className="space-y-2.5">
      {moves.map((move, idx) => (
        <MoveRow
          key={move.id}
          dateKey={dateKey}
          index={idx}
          text={move.text}
          done={move.done}
          onToggle={onToggle}
          onCommitText={onCommitText}
        />
      ))}
    </div>
  </section>
));

const CheckinCard: React.FC<{
  dateKey: string;
  checkin: DayData["checkin"];
  onSetMood: (mood: MoodValue) => void;
  onAdjustSleep: (delta: number) => void;
  onSetSleep: (dateKey: string, val: number | undefined) => void;
  onWaterCupClick: (cupNumber: number) => void;
}> = memo(({ dateKey, checkin, onSetMood, onAdjustSleep, onSetSleep, onWaterCupClick }) => {
  const [sleepDraft, setSleepDraft] = useState(
    checkin.sleepHours === undefined ? "" : String(checkin.sleepHours)
  );
  const sleepDateRef = useRef(dateKey);

  useEffect(() => {
    sleepDateRef.current = dateKey;
    setSleepDraft(checkin.sleepHours === undefined ? "" : String(checkin.sleepHours));
  }, [dateKey, checkin.sleepHours]);

  const commitSleep = (raw: string, targetDate: string) => {
    if (raw.trim() === "") {
      onSetSleep(targetDate, undefined);
      return;
    }
    const val = Number(raw);
    if (!Number.isNaN(val)) {
      onSetSleep(targetDate, Math.max(0, Math.min(24, val)));
    }
  };

  return (
    <WashiCard
      title="check-in"
      subtitle="mood · sleep · hydration"
      tapeColor="lavender"
      tapeTilt="right"
    >
      <div className="space-y-5">
        {/* Mood */}
        <div>
          <p className="text-xs text-[var(--text-muted)] mb-2">mood</p>
          <div className="grid grid-cols-5 gap-1.5">
            {MOOD_OPTIONS.map((opt) => {
              const selected = checkin.mood === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => onSetMood(opt.value)}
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
                  className="min-h-[48px] px-1 py-1.5 rounded-md border flex flex-col items-center justify-center gap-0.5 text-xs font-bold"
                >
                  <span aria-hidden="true" className="text-base leading-none">
                    {opt.glyph}
                  </span>
                  <span className="truncate max-w-full">{opt.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Sleep hours */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1 border-t border-[var(--border-paper)]">
          <div>
            <p className="text-xs text-[var(--text-muted)]">sleep hours</p>
            <p className="text-sm font-bold tabular-nums">
              {typeof checkin.sleepHours === "number"
                ? `${checkin.sleepHours} hrs`
                : "not logged"}
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onAdjustSleep(-0.5)}
              aria-label="Decrease sleep hours"
              className="min-h-[44px] min-w-[44px] rounded-md border border-[var(--border-paper)] bg-[var(--bg-paper-alt)] font-bold hover:opacity-85"
            >
              −
            </button>
            <input
              type="number"
              min={0}
              max={24}
              step={0.5}
              value={sleepDraft}
              onChange={(e) => {
                const raw = e.target.value;
                setSleepDraft(raw);
                commitSleep(raw, sleepDateRef.current);
              }}
              onBlur={() => commitSleep(sleepDraft, sleepDateRef.current)}
              placeholder="hrs"
              aria-label="Sleep hours"
              className="w-16 min-h-[44px] text-center rounded-md border border-[var(--border-paper)] bg-[var(--input-bg)] text-sm tabular-nums"
            />
            <button
              type="button"
              onClick={() => onAdjustSleep(0.5)}
              aria-label="Increase sleep hours"
              className="min-h-[44px] min-w-[44px] rounded-md border border-[var(--border-paper)] bg-[var(--bg-paper-alt)] font-bold hover:opacity-85"
            >
              +
            </button>
          </div>
        </div>

        {/* 8 water cups */}
        <div className="pt-1 border-t border-[var(--border-paper)]">
          <div className="flex items-center justify-between mb-2">
            <p className="text-xs text-[var(--text-muted)]">water</p>
            <p className="text-xs font-bold tabular-nums">
              {checkin.waterCups} / 8 cups
            </p>
          </div>
          <div className="grid grid-cols-8 gap-1.5">
            {Array.from({ length: 8 }).map((_, i) => {
              const cupNum = i + 1;
              const filled = cupNum <= checkin.waterCups;
              return (
                <button
                  key={cupNum}
                  type="button"
                  onClick={() => onWaterCupClick(cupNum)}
                  aria-label={`Water cup ${cupNum} of 8 (${filled ? "filled" : "empty"})`}
                  aria-pressed={filled}
                  style={{
                    backgroundColor: filled
                      ? "var(--accent-secondary)"
                      : "var(--bg-paper-alt)",
                    color: filled
                      ? "var(--accent-secondary-ink)"
                      : "var(--text-muted)",
                    borderColor: filled
                      ? "var(--accent-secondary)"
                      : "var(--border-paper)",
                  }}
                  className="min-h-[44px] rounded-md border flex items-center justify-center"
                >
                  <Droplets className="w-4 h-4" />
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </WashiCard>
  );
});

const TodosCard: React.FC<{
  todos: TodoItem[];
  highlightedTodoId?: string | null;
  onAdd: (text: string) => void;
  onToggle: (id: string) => void;
  onDelete: (id: string) => void;
}> = memo(({ todos, highlightedTodoId, onAdd, onToggle, onDelete }) => {
  const [todoText, setTodoText] = useState("");
  const doneCount = useMemo(() => todos.filter((t) => t.done).length, [todos]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const text = todoText.trim();
    if (!text) return;
    onAdd(text);
    setTodoText("");
  };

  return (
    <WashiCard
      title="to-do list"
      subtitle={`${doneCount} of ${todos.length} done`}
      tapeColor="pink"
      tapeTilt="left"
    >
      <form onSubmit={handleSubmit} className="flex gap-2 mb-4">
        <input
          type="text"
          value={todoText}
          onChange={(e) => setTodoText(e.target.value)}
          placeholder="add a to-do..."
          aria-label="Add a to-do"
          className="flex-1 min-w-0 min-h-[44px] px-3 py-2 text-sm rounded-md bg-[var(--input-bg)] border border-[var(--border-paper)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)]/60"
        />
        <button
          type="submit"
          aria-label="Add to-do"
          style={{
            backgroundColor: "var(--accent-primary)",
            color: "var(--accent-primary-ink)",
          }}
          className="min-h-[44px] min-w-[44px] px-3.5 py-2 rounded-md font-bold text-sm flex items-center justify-center gap-1 shrink-0 hover:opacity-90 transition-opacity"
        >
          <Plus className="w-4 h-4" />
          <span>add</span>
        </button>
      </form>

      {todos.length === 0 ? (
        <p className="text-sm text-[var(--text-muted)] py-3">
          nothing on your list yet. use the input above or the quick-add dock below.
        </p>
      ) : (
        <VirtualList
          items={todos}
          getKey={(t) => t.id}
          estimateRowHeight={60}
          className="divide-y divide-[var(--border-paper)]"
          itemClassName={(todo) =>
            `flex items-center gap-2 py-2 rounded-md ${
              highlightedTodoId === todo.id ? "bg-[#ff4fa3]/20 px-1.5" : ""
            }`
          }
          renderItem={(todo) => (
            <>
              <button
                type="button"
                onClick={() => onToggle(todo.id)}
                aria-label={todo.done ? `Uncheck ${todo.text}` : `Check ${todo.text}`}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center shrink-0"
              >
                <span
                  className={`w-5 h-5 rounded border-2 flex items-center justify-center ${
                    todo.done
                      ? "bg-[var(--accent-primary)] border-[var(--accent-primary)] text-[var(--accent-primary-ink)]"
                      : "border-[var(--text-muted)]"
                  }`}
                >
                  {todo.done && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                </span>
              </button>
              <span
                className={`flex-1 min-w-0 text-sm break-words ${
                  todo.done ? "line-through opacity-55" : ""
                }`}
              >
                {todo.text}
              </span>
              <button
                type="button"
                onClick={() => onDelete(todo.id)}
                aria-label={`Delete to-do ${todo.text}`}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center text-[var(--text-muted)] hover:text-[#ff4fa3] shrink-0"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </>
          )}
        />
      )}
    </WashiCard>
  );
});

export const TodayPage: React.FC<TodayPageProps> = memo(({
  startDate,
  selectedDate,
  onChangeDate,
  userName,
  onChangeUserName,
  dayData,
  onUpdateDay,
  highlightedTodoId,
}) => {
  const endDate = useMemo(() => getWindowEndDate(startDate), [startDate]);
  const weekday = useMemo(() => getWeekdayName(selectedDate), [selectedDate]);
  const { dayOfYear, daysInYear } = useMemo(
    () => getCalendarDayOfYear(selectedDate),
    [selectedDate]
  );
  const readableDate = useMemo(() => formatReadableDate(selectedDate), [selectedDate]);

  const canGoPrev = selectedDate > startDate;
  const canGoNext = selectedDate < endDate;

  const handleAddPlan = useCallback(
    (text: string, time: string) => {
      onUpdateDay(selectedDate, (prev) => ({
        ...prev,
        plans: [
          ...prev.plans,
          { id: makeId("plan"), text, time: time || undefined, done: false },
        ],
      }));
    },
    [selectedDate, onUpdateDay]
  );

  const handleTogglePlan = useCallback(
    (id: string) => {
      onUpdateDay(selectedDate, (prev) => ({
        ...prev,
        plans: prev.plans.map((p) => (p.id === id ? { ...p, done: !p.done } : p)),
      }));
    },
    [selectedDate, onUpdateDay]
  );

  const handleDeletePlan = useCallback(
    (id: string) => {
      onUpdateDay(selectedDate, (prev) => ({
        ...prev,
        plans: prev.plans.filter((p) => p.id !== id),
      }));
    },
    [selectedDate, onUpdateDay]
  );

  const handleMoveToggle = useCallback(
    (index: number) => {
      onUpdateDay(selectedDate, (prev) => {
        const nextMoves = [...prev.moves] as DayData["moves"];
        nextMoves[index] = { ...nextMoves[index], done: !nextMoves[index].done };
        return { ...prev, moves: nextMoves };
      });
    },
    [selectedDate, onUpdateDay]
  );

  const handleMoveCommitText = useCallback(
    (targetDate: string, index: number, text: string) => {
      onUpdateDay(targetDate, (prev) => {
        if (prev.moves[index]?.text === text) return prev;
        const nextMoves = [...prev.moves] as DayData["moves"];
        nextMoves[index] = { ...nextMoves[index], text };
        return { ...prev, moves: nextMoves };
      });
    },
    [onUpdateDay]
  );

  const handleSetMood = useCallback(
    (mood: MoodValue) => {
      onUpdateDay(selectedDate, (prev) => ({
        ...prev,
        checkin: {
          ...prev.checkin,
          mood: prev.checkin.mood === mood ? undefined : mood,
        },
      }));
    },
    [selectedDate, onUpdateDay]
  );

  const handleAdjustSleep = useCallback(
    (delta: number) => {
      onUpdateDay(selectedDate, (prev) => {
        const current = prev.checkin.sleepHours ?? 7.5;
        const next = Math.max(0, Math.min(24, Math.round((current + delta) * 2) / 2));
        return {
          ...prev,
          checkin: { ...prev.checkin, sleepHours: next },
        };
      });
    },
    [selectedDate, onUpdateDay]
  );

  const handleSetSleep = useCallback(
    (targetDate: string, val: number | undefined) => {
      onUpdateDay(targetDate, (prev) => {
        if (prev.checkin.sleepHours === val) return prev;
        return {
          ...prev,
          checkin: { ...prev.checkin, sleepHours: val },
        };
      });
    },
    [onUpdateDay]
  );

  const handleWaterCupClick = useCallback(
    (cupNumber: number) => {
      onUpdateDay(selectedDate, (prev) => ({
        ...prev,
        checkin: {
          ...prev.checkin,
          waterCups: prev.checkin.waterCups === cupNumber ? cupNumber - 1 : cupNumber,
        },
      }));
    },
    [selectedDate, onUpdateDay]
  );

  const handleAddTodo = useCallback(
    (text: string) => {
      onUpdateDay(selectedDate, (prev) => ({
        ...prev,
        todos: [...prev.todos, { id: makeId("todo"), text, done: false }],
      }));
    },
    [selectedDate, onUpdateDay]
  );

  const handleToggleTodo = useCallback(
    (id: string) => {
      onUpdateDay(selectedDate, (prev) => ({
        ...prev,
        todos: prev.todos.map((t) => (t.id === id ? { ...t, done: !t.done } : t)),
      }));
    },
    [selectedDate, onUpdateDay]
  );

  const handleDeleteTodo = useCallback(
    (id: string) => {
      onUpdateDay(selectedDate, (prev) => ({
        ...prev,
        todos: prev.todos.filter((t) => t.id !== id),
      }));
    },
    [selectedDate, onUpdateDay]
  );

  return (
    <div className="space-y-6">
      {/* Header row: Weekday ransom title + date controls */}
      <header className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <RansomTitle text={weekday} />
          <div className="flex items-center gap-1.5 bg-[var(--bg-paper)] border border-[var(--border-paper)] rounded-lg p-1 shadow-sm">
            <button
              type="button"
              disabled={!canGoPrev}
              onClick={() => onChangeDate(shiftDateInWindow(selectedDate, -1, startDate))}
              aria-label="Previous day"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-md hover:bg-[var(--bg-paper-alt)] disabled:opacity-35 disabled:cursor-not-allowed"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <div className="px-2 text-center">
              <p className="text-sm font-bold text-[var(--text-primary)] whitespace-nowrap tabular-nums">
                {readableDate}
              </p>
              <p className="text-xs text-[var(--text-muted)] whitespace-nowrap tabular-nums">
                day {dayOfYear} of {daysInYear}
              </p>
            </div>
            <button
              type="button"
              disabled={!canGoNext}
              onClick={() => onChangeDate(shiftDateInWindow(selectedDate, 1, startDate))}
              aria-label="Next day"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-md hover:bg-[var(--bg-paper-alt)] disabled:opacity-35 disabled:cursor-not-allowed"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Live greeting with inline editable name */}
        <GreetingLine userName={userName} onChangeUserName={onChangeUserName} />
      </header>

      {/* Main 2-column scrapbook grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        <PlansCard
          selectedDate={selectedDate}
          readableDate={readableDate}
          plans={dayData.plans}
          onAdd={handleAddPlan}
          onToggle={handleTogglePlan}
          onDelete={handleDeletePlan}
        />

        <MovesCard
          dateKey={selectedDate}
          moves={dayData.moves}
          onToggle={handleMoveToggle}
          onCommitText={handleMoveCommitText}
        />

        <div className="card-defer pt-4 -mt-4">
          <CheckinCard
            dateKey={selectedDate}
            checkin={dayData.checkin}
            onSetMood={handleSetMood}
            onAdjustSleep={handleAdjustSleep}
            onSetSleep={handleSetSleep}
            onWaterCupClick={handleWaterCupClick}
          />
        </div>

        <div className="card-defer pt-4 -mt-4">
          <TodosCard
            todos={dayData.todos}
            highlightedTodoId={highlightedTodoId}
            onAdd={handleAddTodo}
            onToggle={handleToggleTodo}
            onDelete={handleDeleteTodo}
          />
        </div>
      </div>
    </div>
  );
});
