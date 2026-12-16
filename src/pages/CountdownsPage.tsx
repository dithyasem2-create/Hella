import React, { memo, useCallback, useEffect, useMemo, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { CountdownItem } from "../types";
import {
  addDays,
  clampDateToWindow,
  formatReadableDate,
  getDaysLeftFromToday,
  getWindowEndDate,
  isDateInWindow,
} from "../utils/dates";
import { makeId } from "../utils/storage";
import { RansomTitle } from "../components/RansomTitle";
import { WashiCard } from "../components/WashiCard";
import { VirtualList } from "../components/VirtualList";

interface CountdownsPageProps {
  startDate: string;
  selectedDate: string;
  yearLabel: string;
  countdowns: CountdownItem[];
  onChangeCountdowns: (items: CountdownItem[]) => void;
}

const CountdownForm: React.FC<{
  startDate: string;
  endDate: string;
  selectedDate: string;
  onAdd: (name: string, date: string) => void;
}> = memo(({ startDate, endDate, selectedDate, onAdd }) => {
  const [name, setName] = useState("");
  const [date, setDate] = useState(() =>
    clampDateToWindow(addDays(selectedDate, 14), startDate)
  );

  useEffect(() => {
    setDate((prev) =>
      isDateInWindow(prev, startDate)
        ? prev
        : clampDateToWindow(addDays(selectedDate, 14), startDate)
    );
  }, [startDate, selectedDate]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed || !date) return;
    onAdd(trimmed, date);
    setName("");
  };

  return (
    <WashiCard title="add a countdown" tapeColor="pink" tapeTilt="left">
      <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-2">
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="exam, deadline, concert..."
          aria-label="Countdown name"
          className="flex-1 min-w-0 min-h-[44px] px-3 py-2 text-sm rounded-md bg-[var(--input-bg)] border border-[var(--border-paper)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)]/60"
        />
        <input
          type="date"
          value={date}
          min={startDate}
          max={endDate}
          onChange={(e) => setDate(e.target.value)}
          aria-label="Countdown target date"
          className="sm:w-44 min-h-[44px] px-3 py-2 text-sm rounded-md bg-[var(--input-bg)] border border-[var(--border-paper)] text-[var(--text-primary)]"
        />
        <button
          type="submit"
          aria-label="Add countdown"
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
    </WashiCard>
  );
});

export const CountdownsPage: React.FC<CountdownsPageProps> = memo(
  ({ startDate, selectedDate, yearLabel, countdowns, onChangeCountdowns }) => {
    const endDate = useMemo(() => getWindowEndDate(startDate), [startDate]);

    const handleAdd = useCallback(
      (name: string, date: string) => {
        onChangeCountdowns([
          ...countdowns,
          { id: makeId("cd"), name, date },
        ]);
      },
      [countdowns, onChangeCountdowns]
    );

    const handleDelete = useCallback(
      (id: string) => {
        onChangeCountdowns(countdowns.filter((c) => c.id !== id));
      },
      [countdowns, onChangeCountdowns]
    );

    const sorted = useMemo(
      () =>
        countdowns
          .filter((c) => c.date >= startDate && c.date <= endDate)
          .sort((a, b) => a.date.localeCompare(b.date)),
      [countdowns, startDate, endDate]
    );
    const outsideCount = countdowns.length - sorted.length;

    const getKey = useCallback((item: CountdownItem) => item.id, []);
    const renderItem = useCallback(
      (item: CountdownItem) => {
        const daysLeft = getDaysLeftFromToday(item.date);
        const label =
          daysLeft === 0
            ? "today!"
            : daysLeft > 0
              ? `${daysLeft} ${daysLeft === 1 ? "day" : "days"} left`
              : `${Math.abs(daysLeft)} ${Math.abs(daysLeft) === 1 ? "day" : "days"} ago`;

        return (
          <>
            <div className="min-w-0 flex-1">
              <p className="text-sm sm:text-base font-bold break-words">
                {item.name}
              </p>
              <p className="text-xs text-[var(--text-muted)] tabular-nums mt-0.5">
                {formatReadableDate(item.date)}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span
                style={{
                  color:
                    daysLeft >= 0
                      ? "var(--accent-primary)"
                      : "var(--text-muted)",
                }}
                className="font-hand text-2xl font-bold tabular-nums whitespace-nowrap"
              >
                {label}
              </span>
              <button
                type="button"
                onClick={() => handleDelete(item.id)}
                aria-label={`Delete countdown ${item.name}`}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center text-[var(--text-muted)] hover:text-[#ff4fa3]"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </>
        );
      },
      [handleDelete]
    );

    return (
      <div className="space-y-6">
        <header>
          <RansomTitle text="Countdowns" />
          <p className="font-hand text-xl text-[var(--text-muted)] mt-1">
            exams, deadlines, trips, and big days ahead in {yearLabel}
          </p>
        </header>

        <CountdownForm
          startDate={startDate}
          endDate={endDate}
          selectedDate={selectedDate}
          onAdd={handleAdd}
        />

        <WashiCard
          title="upcoming dates"
          subtitle={`${sorted.length} saved · sorted by date`}
          tapeColor="purple"
          tapeTilt="right"
        >
          {sorted.length === 0 ? (
            <p className="text-sm text-[var(--text-muted)] py-4">
              no countdowns in {yearLabel} yet. add an exam, project deadline, or celebration above.
            </p>
          ) : (
            <VirtualList
              items={sorted}
              getKey={getKey}
              renderItem={renderItem}
              estimateRowHeight={72}
              className="divide-y divide-[var(--border-paper)]"
              itemClassName="flex items-center justify-between gap-3 py-3"
            />
          )}
          {outsideCount > 0 && (
            <p className="text-xs text-[var(--text-muted)] mt-3 pt-3 border-t border-[var(--border-paper)]">
              {outsideCount} {outsideCount === 1 ? "countdown" : "countdowns"}{" "}
              outside {yearLabel} {outsideCount === 1 ? "stays" : "stay"} saved
              and will reappear if you shift your start date.
            </p>
          )}
        </WashiCard>
      </div>
    );
  }
);
