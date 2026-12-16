import React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { DayData } from "../types";
import {
  getDaysInMonth2027,
  getFullMoonsInMonth,
  MONTH_NAMES,
  pad2,
  SHORT_WEEKDAYS,
  YEAR_2027,
} from "../utils/dates";
import { RansomTitle } from "../components/RansomTitle";
import { WashiCard } from "../components/WashiCard";

interface MonthPageProps {
  monthIndex: number; // 0..11 in 2027
  onChangeMonth: (monthIndex: number) => void;
  selectedDate: string;
  days: Record<string, DayData>;
  onOpenDay: (dateKey: string) => void;
}

export const MonthPage: React.FC<MonthPageProps> = ({
  monthIndex,
  onChangeMonth,
  selectedDate,
  days,
  onOpenDay,
}) => {
  const daysInMonth = getDaysInMonth2027(monthIndex);
  const firstWeekday = new Date(YEAR_2027, monthIndex, 1).getDay();
  const fullMoons = getFullMoonsInMonth(monthIndex);
  const fullMoonSet = new Set(fullMoons.map((fm) => fm.dateKey));

  const cells: Array<number | null> = [
    ...Array.from({ length: firstWeekday }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <RansomTitle text={MONTH_NAMES[monthIndex]} />
          <p className="font-hand text-xl text-[var(--text-muted)] mt-1">
            2027 · tap any day to open it in Today
          </p>
        </div>

        <div className="flex items-center gap-1.5 bg-[var(--bg-paper)] border border-[var(--border-paper)] rounded-lg p-1 shadow-sm">
          <button
            type="button"
            disabled={monthIndex <= 0}
            onClick={() => onChangeMonth(monthIndex - 1)}
            aria-label="Previous month in 2027"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-md hover:bg-[var(--bg-paper-alt)] disabled:opacity-35 disabled:cursor-not-allowed transition-colors"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <span className="px-2 text-sm font-bold whitespace-nowrap tabular-nums">
            {MONTH_NAMES[monthIndex]} 2027
          </span>
          <button
            type="button"
            disabled={monthIndex >= 11}
            onClick={() => onChangeMonth(monthIndex + 1)}
            aria-label="Next month in 2027"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-md hover:bg-[var(--bg-paper-alt)] disabled:opacity-35 disabled:cursor-not-allowed transition-colors"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>
      </header>

      <WashiCard tapeColor="purple" tapeTilt="center">
        {/* Weekday labels */}
        <div className="grid grid-cols-7 gap-1 sm:gap-2 mb-2">
          {SHORT_WEEKDAYS.map((wd) => (
            <div
              key={wd}
              className="text-center text-xs font-bold text-[var(--text-muted)] py-1"
            >
              {wd}
            </div>
          ))}
        </div>

        {/* Calendar grid */}
        <div className="grid grid-cols-7 gap-1 sm:gap-2">
          {cells.map((dayNum, idx) => {
            if (dayNum === null) {
              return <div key={`empty-${idx}`} className="min-h-[56px] sm:min-h-[74px]" />;
            }
            const dateKey = `${YEAR_2027}-${pad2(monthIndex + 1)}-${pad2(dayNum)}`;
            const dayData = days[dateKey];
            const plansCount = dayData?.plans?.length ?? 0;
            const isFullMoon = fullMoonSet.has(dateKey);
            const isSelected = selectedDate === dateKey;
            const dotCount = Math.min(plansCount, 4);

            return (
              <button
                key={dateKey}
                type="button"
                onClick={() => onOpenDay(dateKey)}
                aria-label={`${MONTH_NAMES[monthIndex]} ${dayNum}, 2027${
                  plansCount > 0 ? `, ${plansCount} plans` : ""
                }${isFullMoon ? ", full moon" : ""}`}
                style={{
                  borderColor: isSelected
                    ? "var(--accent-primary)"
                    : "var(--border-paper)",
                  backgroundColor: isSelected
                    ? "var(--bg-paper-alt)"
                    : "transparent",
                }}
                className={`min-h-[56px] sm:min-h-[74px] p-1.5 sm:p-2 rounded-lg border flex flex-col justify-between items-start text-left transition-colors hover:bg-[var(--bg-paper-alt)] ${
                  isSelected ? "ring-2 ring-[var(--accent-primary)]" : ""
                }`}
              >
                <div className="w-full flex items-start justify-between gap-0.5">
                  <span className="text-xs sm:text-sm font-bold tabular-nums">
                    {dayNum}
                  </span>
                  {isFullMoon && (
                    <span title="Full moon" aria-hidden="true" className="text-xs sm:text-sm leading-none">
                      🌕
                    </span>
                  )}
                </div>

                {plansCount > 0 && (
                  <div className="flex flex-wrap items-center gap-1 mt-1">
                    {Array.from({ length: dotCount }).map((_, dIdx) => (
                      <span
                        key={dIdx}
                        aria-hidden="true"
                        style={{
                          backgroundColor:
                            dIdx % 2 === 0
                              ? "var(--accent-primary)"
                              : "var(--accent-secondary)",
                        }}
                        className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full"
                      />
                    ))}
                    {plansCount > 4 && (
                      <span className="text-[10px] text-[var(--text-muted)] leading-none tabular-nums">
                        +{plansCount - 4}
                      </span>
                    )}
                  </div>
                )}
              </button>
            );
          })}
        </div>

        {/* Full moon caption in local time zone */}
        <div className="mt-4 pt-3 border-t border-[var(--border-paper)] flex flex-wrap items-center justify-between gap-2 text-sm">
          <p className="text-[var(--text-primary)]">
            {fullMoons.length > 0 ? (
              <>
                <span aria-hidden="true" className="mr-1.5">
                  🌕
                </span>
                full moon:{" "}
                <span className="font-bold text-[var(--accent-secondary)]">
                  {fullMoons.map((fm) => fm.label).join(" · ")}
                </span>
              </>
            ) : (
              <span className="text-[var(--text-muted)]">
                no full moon in {MONTH_NAMES[monthIndex]} in your local time zone
              </span>
            )}
          </p>
          <p className="text-xs text-[var(--text-muted)]">
            dots = scheduled plans
          </p>
        </div>
      </WashiCard>
    </div>
  );
};
