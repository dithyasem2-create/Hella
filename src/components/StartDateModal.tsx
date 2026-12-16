import React, { useState } from "react";
import { CalendarDays } from "lucide-react";
import {
  formatReadableDate,
  getQuickJan1DateKey,
  getTodayDateKey,
  getWindowEndDate,
  isValidDateKey,
} from "../utils/dates";

interface StartDateModalProps {
  open: boolean;
  onConfirmStartDate: (dateKey: string) => void;
}

export const StartDateModal: React.FC<StartDateModalProps> = React.memo(({
  open,
  onConfirmStartDate,
}) => {
  const [pickedDate, setPickedDate] = useState<string>(() => getTodayDateKey());

  if (!open) return null;

  const jan1Date = getQuickJan1DateKey();
  const valid = isValidDateKey(pickedDate);
  const previewEnd = valid ? getWindowEndDate(pickedDate) : null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!valid) return;
    onConfirmStartDate(pickedDate);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="start-date-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
    >
      <div className="paper-card w-full max-w-md rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex items-start gap-3">
          <div
            style={{
              backgroundColor: "var(--accent-primary)",
              color: "var(--accent-primary-ink)",
            }}
            className="w-10 h-10 rounded-lg flex items-center justify-center shrink-0"
          >
            <CalendarDays className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h2
              id="start-date-modal-title"
              className="font-hand text-3xl font-bold leading-tight"
            >
              When does your planner start?
            </h2>
            <p className="text-xs text-[var(--text-muted)] mt-1 leading-relaxed">
              Your planner runs for 365 days from this date. You can change it
              anytime in Settings without losing saved entries.
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="first-launch-start-date"
              className="block text-xs font-bold text-[var(--text-muted)]"
            >
              start date
            </label>
            <input
              id="first-launch-start-date"
              type="date"
              value={pickedDate}
              onChange={(e) => setPickedDate(e.target.value)}
              required
              className="w-full min-h-[44px] px-3 py-2 text-sm rounded-md bg-[var(--input-bg)] border border-[var(--border-paper)] text-[var(--text-primary)]"
            />
            {valid && previewEnd && (
              <p className="text-xs text-[var(--text-muted)] tabular-nums">
                {formatReadableDate(pickedDate)} – {formatReadableDate(previewEnd)}{" "}
                (365 days)
              </p>
            )}
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <button
              type="submit"
              disabled={!valid}
              style={{
                backgroundColor: "var(--accent-primary)",
                color: "var(--accent-primary-ink)",
              }}
              className="flex-1 min-h-[44px] px-4 py-2 rounded-md font-bold text-sm hover:opacity-90 disabled:opacity-45"
            >
              Start planner
            </button>
            <button
              type="button"
              onClick={() => onConfirmStartDate(jan1Date)}
              className="min-h-[44px] px-4 py-2 rounded-md border border-[var(--border-paper)] bg-[var(--bg-paper-alt)] font-bold text-sm hover:opacity-90 whitespace-nowrap"
            >
              Start on Jan 1
            </button>
          </div>
        </form>
      </div>
    </div>
  );
});
