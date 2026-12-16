import React, { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { CountdownItem } from "../types";
import { formatReadableDate, getDaysLeftFromToday } from "../utils/dates";
import { makeId } from "../utils/storage";
import { RansomTitle } from "../components/RansomTitle";
import { WashiCard } from "../components/WashiCard";

interface CountdownsPageProps {
  countdowns: CountdownItem[];
  onChangeCountdowns: (items: CountdownItem[]) => void;
}

export const CountdownsPage: React.FC<CountdownsPageProps> = ({
  countdowns,
  onChangeCountdowns,
}) => {
  const [name, setName] = useState("");
  const [date, setDate] = useState("2027-01-15");

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed || !date) return;
    onChangeCountdowns([
      ...countdowns,
      { id: makeId("cd"), name: trimmed, date },
    ]);
    setName("");
  };

  const handleDelete = (id: string) => {
    onChangeCountdowns(countdowns.filter((c) => c.id !== id));
  };

  const sorted = [...countdowns].sort((a, b) => a.date.localeCompare(b.date));

  return (
    <div className="space-y-6">
      <header>
        <RansomTitle text="Countdowns" />
        <p className="font-hand text-xl text-[var(--text-muted)] mt-1">
          exams, deadlines, trips, and big days ahead
        </p>
      </header>

      <WashiCard title="add a countdown" tapeColor="pink" tapeTilt="left">
        <form onSubmit={handleAdd} className="flex flex-col sm:flex-row gap-2">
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

      <WashiCard
        title="upcoming dates"
        subtitle={`${sorted.length} saved · sorted by date`}
        tapeColor="purple"
        tapeTilt="right"
      >
        {sorted.length === 0 ? (
          <p className="text-sm text-[var(--text-muted)] py-4">
            no countdowns yet. add an exam, project deadline, or celebration above.
          </p>
        ) : (
          <ul className="divide-y divide-[var(--border-paper)]">
            {sorted.map((item) => {
              const daysLeft = getDaysLeftFromToday(item.date);
              const label =
                daysLeft === 0
                  ? "today!"
                  : daysLeft > 0
                    ? `${daysLeft} ${daysLeft === 1 ? "day" : "days"} left`
                    : `${Math.abs(daysLeft)} ${Math.abs(daysLeft) === 1 ? "day" : "days"} ago`;

              return (
                <li
                  key={item.id}
                  className="flex items-center justify-between gap-3 py-3"
                >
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
                </li>
              );
            })}
          </ul>
        )}
      </WashiCard>
    </div>
  );
};
