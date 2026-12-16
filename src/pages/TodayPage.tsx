import React, { useState } from "react";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Droplets,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import { DayData, MoodValue } from "../types";
import {
  formatReadableDate,
  getDayOfYear2027,
  getTimeGreeting,
  getWeekdayName,
  MAX_DATE_2027,
  MIN_DATE_2027,
  shiftDate2027,
} from "../utils/dates";
import { makeId } from "../utils/storage";
import { RansomTitle } from "../components/RansomTitle";
import { WashiCard } from "../components/WashiCard";

interface TodayPageProps {
  selectedDate: string;
  onChangeDate: (dateKey: string) => void;
  userName: string;
  onChangeUserName: (name: string) => void;
  dayData: DayData;
  onUpdateDay: (updater: (prev: DayData) => DayData) => void;
  highlightedTodoId?: string | null;
}

const MOOD_OPTIONS: Array<{ value: MoodValue; label: string; glyph: string }> = [
  { value: "great", label: "great", glyph: "★" },
  { value: "good", label: "good", glyph: "☺" },
  { value: "okay", label: "okay", glyph: "—" },
  { value: "low", label: "low", glyph: "☁" },
  { value: "rough", label: "rough", glyph: "⚡" },
];

export const TodayPage: React.FC<TodayPageProps> = ({
  selectedDate,
  onChangeDate,
  userName,
  onChangeUserName,
  dayData,
  onUpdateDay,
  highlightedTodoId,
}) => {
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState(userName);
  const [planText, setPlanText] = useState("");
  const [planTime, setPlanTime] = useState("");
  const [todoText, setTodoText] = useState("");

  const weekday = getWeekdayName(selectedDate);
  const dayNum = getDayOfYear2027(selectedDate);
  const readableDate = formatReadableDate(selectedDate);
  const greeting = getTimeGreeting();

  const canGoPrev = selectedDate > MIN_DATE_2027;
  const canGoNext = selectedDate < MAX_DATE_2027;

  const commitName = () => {
    const cleaned = nameDraft.trim() || "friend";
    onChangeUserName(cleaned);
    setNameDraft(cleaned);
    setEditingName(false);
  };

  const handleAddPlan = (e: React.FormEvent) => {
    e.preventDefault();
    const text = planText.trim();
    if (!text) return;
    onUpdateDay((prev) => ({
      ...prev,
      plans: [
        ...prev.plans,
        { id: makeId("plan"), text, time: planTime.trim() || undefined, done: false },
      ],
    }));
    setPlanText("");
    setPlanTime("");
  };

  const handleTogglePlan = (id: string) => {
    onUpdateDay((prev) => ({
      ...prev,
      plans: prev.plans.map((p) => (p.id === id ? { ...p, done: !p.done } : p)),
    }));
  };

  const handleDeletePlan = (id: string) => {
    onUpdateDay((prev) => ({
      ...prev,
      plans: prev.plans.filter((p) => p.id !== id),
    }));
  };

  const handleMoveToggle = (index: number) => {
    onUpdateDay((prev) => {
      const nextMoves = [...prev.moves] as DayData["moves"];
      nextMoves[index] = { ...nextMoves[index], done: !nextMoves[index].done };
      return { ...prev, moves: nextMoves };
    });
  };

  const handleMoveText = (index: number, text: string) => {
    onUpdateDay((prev) => {
      const nextMoves = [...prev.moves] as DayData["moves"];
      nextMoves[index] = { ...nextMoves[index], text };
      return { ...prev, moves: nextMoves };
    });
  };

  const handleAddTodo = (e: React.FormEvent) => {
    e.preventDefault();
    const text = todoText.trim();
    if (!text) return;
    onUpdateDay((prev) => ({
      ...prev,
      todos: [...prev.todos, { id: makeId("todo"), text, done: false }],
    }));
    setTodoText("");
  };

  const handleToggleTodo = (id: string) => {
    onUpdateDay((prev) => ({
      ...prev,
      todos: prev.todos.map((t) => (t.id === id ? { ...t, done: !t.done } : t)),
    }));
  };

  const handleDeleteTodo = (id: string) => {
    onUpdateDay((prev) => ({
      ...prev,
      todos: prev.todos.filter((t) => t.id !== id),
    }));
  };

  const setMood = (mood: MoodValue) => {
    onUpdateDay((prev) => ({
      ...prev,
      checkin: {
        ...prev.checkin,
        mood: prev.checkin.mood === mood ? undefined : mood,
      },
    }));
  };

  const adjustSleep = (delta: number) => {
    onUpdateDay((prev) => {
      const current = prev.checkin.sleepHours ?? 7.5;
      const next = Math.max(0, Math.min(24, Math.round((current + delta) * 2) / 2));
      return {
        ...prev,
        checkin: { ...prev.checkin, sleepHours: next },
      };
    });
  };

  const handleWaterCupClick = (cupNumber: number) => {
    onUpdateDay((prev) => ({
      ...prev,
      checkin: {
        ...prev.checkin,
        waterCups: prev.checkin.waterCups === cupNumber ? cupNumber - 1 : cupNumber,
      },
    }));
  };

  return (
    <div className="space-y-6">
      {/* Header row: Weekday ransom title + 2027 date controls */}
      <header className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <RansomTitle text={weekday} />
          <div className="flex items-center gap-1.5 bg-[var(--bg-paper)] border border-[var(--border-paper)] rounded-lg p-1 shadow-sm">
            <button
              type="button"
              disabled={!canGoPrev}
              onClick={() => onChangeDate(shiftDate2027(selectedDate, -1))}
              aria-label="Previous day in 2027"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-md hover:bg-[var(--bg-paper-alt)] disabled:opacity-35 disabled:cursor-not-allowed transition-colors"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <div className="px-2 text-center">
              <p className="text-sm font-bold text-[var(--text-primary)] whitespace-nowrap tabular-nums">
                {readableDate}
              </p>
              <p className="text-xs text-[var(--text-muted)] whitespace-nowrap tabular-nums">
                day {dayNum} of 365
              </p>
            </div>
            <button
              type="button"
              disabled={!canGoNext}
              onClick={() => onChangeDate(shiftDate2027(selectedDate, 1))}
              aria-label="Next day in 2027"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-md hover:bg-[var(--bg-paper-alt)] disabled:opacity-35 disabled:cursor-not-allowed transition-colors"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Greeting with inline editable name */}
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
              aria-label={`Edit name (${userName})`}
              className="inline-flex items-center gap-1.5 underline decoration-wavy decoration-[var(--accent-primary)] underline-offset-4 hover:opacity-85 min-h-[44px] px-1"
            >
              <span>{userName}</span>
              <Pencil className="w-4 h-4 text-[var(--text-muted)]" />
            </button>
          )}
        </div>
      </header>

      {/* Main 2-column scrapbook grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        {/* Card 1: Today's calendar */}
        <WashiCard
          title="today's calendar"
          subtitle="plans & appointments"
          tapeColor="purple"
          tapeTilt="left"
        >
          <form onSubmit={handleAddPlan} className="flex flex-wrap sm:flex-nowrap gap-2 mb-4">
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

          {dayData.plans.length === 0 ? (
            <p className="text-sm text-[var(--text-muted)] py-3">
              no plans yet for {readableDate}. keep it spacious or jot one down.
            </p>
          ) : (
            <ul className="divide-y divide-[var(--border-paper)]">
              {dayData.plans.map((plan) => (
                <li key={plan.id} className="flex items-center gap-2 py-2">
                  <button
                    type="button"
                    onClick={() => handleTogglePlan(plan.id)}
                    aria-label={plan.done ? `Uncheck ${plan.text}` : `Check ${plan.text}`}
                    className="min-h-[44px] min-w-[44px] flex items-center justify-center shrink-0"
                  >
                    <span
                      className={`w-5 h-5 rounded border-2 flex items-center justify-center transition-colors ${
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
                    onClick={() => handleDeletePlan(plan.id)}
                    aria-label={`Delete plan ${plan.text}`}
                    className="min-h-[44px] min-w-[44px] flex items-center justify-center text-[var(--text-muted)] hover:text-[#ff4fa3] transition-colors shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </WashiCard>

        {/* Card 2: Your 3 moves (Hot pink sticky note) */}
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
            {dayData.moves.map((move, idx) => (
              <div
                key={move.id}
                className="flex items-center gap-2 border-b border-[#0d0a14]/25 pb-1"
              >
                <button
                  type="button"
                  onClick={() => handleMoveToggle(idx)}
                  aria-label={`Mark move ${idx + 1} ${move.done ? "incomplete" : "complete"}`}
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center shrink-0"
                >
                  <span
                    className={`w-6 h-6 rounded-sm border-2 border-[#0d0a14] flex items-center justify-center ${
                      move.done ? "bg-[#0d0a14] text-[#ff4fa3]" : "bg-[#fff7fc]/75"
                    }`}
                  >
                    {move.done && <Check className="w-4 h-4 stroke-[3]" />}
                  </span>
                </button>
                <input
                  type="text"
                  value={move.text}
                  onChange={(e) => handleMoveText(idx, e.target.value)}
                  placeholder={`move #${idx + 1}...`}
                  aria-label={`Move ${idx + 1}`}
                  className={`flex-1 min-w-0 min-h-[44px] bg-transparent text-sm sm:text-base text-[#0d0a14] placeholder:text-[#0d0a14]/55 focus:outline-none ${
                    move.done ? "line-through opacity-65" : ""
                  }`}
                />
              </div>
            ))}
          </div>
        </section>

        {/* Card 3: Check-in (mood, sleep hours, 8 water cups) */}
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
                  const selected = dayData.checkin.mood === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setMood(opt.value)}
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
                      className="min-h-[48px] px-1 py-1.5 rounded-md border flex flex-col items-center justify-center gap-0.5 text-xs font-bold transition-colors"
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
                  {typeof dayData.checkin.sleepHours === "number"
                    ? `${dayData.checkin.sleepHours} hrs`
                    : "not logged"}
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => adjustSleep(-0.5)}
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
                  value={dayData.checkin.sleepHours ?? ""}
                  onChange={(e) => {
                    const val = e.target.value === "" ? undefined : Number(e.target.value);
                    onUpdateDay((prev) => ({
                      ...prev,
                      checkin: {
                        ...prev.checkin,
                        sleepHours:
                          val === undefined || Number.isNaN(val)
                            ? undefined
                            : Math.max(0, Math.min(24, val)),
                      },
                    }));
                  }}
                  placeholder="hrs"
                  aria-label="Sleep hours"
                  className="w-16 min-h-[44px] text-center rounded-md border border-[var(--border-paper)] bg-[var(--input-bg)] text-sm tabular-nums"
                />
                <button
                  type="button"
                  onClick={() => adjustSleep(0.5)}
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
                  {dayData.checkin.waterCups} / 8 cups
                </p>
              </div>
              <div className="grid grid-cols-8 gap-1.5">
                {Array.from({ length: 8 }).map((_, i) => {
                  const cupNum = i + 1;
                  const filled = cupNum <= dayData.checkin.waterCups;
                  return (
                    <button
                      key={cupNum}
                      type="button"
                      onClick={() => handleWaterCupClick(cupNum)}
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
                      className="min-h-[44px] rounded-md border flex items-center justify-center transition-colors"
                    >
                      <Droplets className="w-4 h-4" />
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </WashiCard>

        {/* Card 4: To-do list */}
        <WashiCard
          title="to-do list"
          subtitle={`${dayData.todos.filter((t) => t.done).length} of ${dayData.todos.length} done`}
          tapeColor="pink"
          tapeTilt="left"
        >
          <form onSubmit={handleAddTodo} className="flex gap-2 mb-4">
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

          {dayData.todos.length === 0 ? (
            <p className="text-sm text-[var(--text-muted)] py-3">
              nothing on your list yet. use the input above or the quick-add dock below.
            </p>
          ) : (
            <ul className="divide-y divide-[var(--border-paper)]">
              {dayData.todos.map((todo) => {
                const isHighlighted = highlightedTodoId === todo.id;
                return (
                  <li
                    key={todo.id}
                    className={`flex items-center gap-2 py-2 rounded-md transition-colors ${
                      isHighlighted ? "bg-[#ff4fa3]/20 px-1.5" : ""
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => handleToggleTodo(todo.id)}
                      aria-label={todo.done ? `Uncheck ${todo.text}` : `Check ${todo.text}`}
                      className="min-h-[44px] min-w-[44px] flex items-center justify-center shrink-0"
                    >
                      <span
                        className={`w-5 h-5 rounded border-2 flex items-center justify-center transition-colors ${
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
                      onClick={() => handleDeleteTodo(todo.id)}
                      aria-label={`Delete to-do ${todo.text}`}
                      className="min-h-[44px] min-w-[44px] flex items-center justify-center text-[var(--text-muted)] hover:text-[#ff4fa3] transition-colors shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </WashiCard>
      </div>
    </div>
  );
};
