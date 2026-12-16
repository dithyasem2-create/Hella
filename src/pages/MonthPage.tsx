import React, { useMemo } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { DayData, MoneyEntry } from "../types";
import {
  getWindowEndDate,
  pad2,
  SHORT_WEEKDAYS,
  WindowMonth,
} from "../utils/dates";
import { getFullMoonsInMonth } from "../utils/moon";
import { getRemainingMinor } from "../utils/money";
import { RansomTitle } from "../components/RansomTitle";
import { WashiCard } from "../components/WashiCard";

interface MonthPageProps {
  startDate: string;
  windowMonths: WindowMonth[];
  monthKey: string; // YYYY-MM
  onChangeMonthKey: (monthKey: string) => void;
  selectedDate: string;
  days: Record<string, DayData>;
  money: MoneyEntry[];
  onOpenDay: (dateKey: string) => void;
}

export const MonthPage: React.FC<MonthPageProps> = React.memo(({
  startDate,
  windowMonths,
  monthKey,
  onChangeMonthKey,
  selectedDate,
  days,
  money,
  onOpenDay,
}) => {
  const endDate = useMemo(() => getWindowEndDate(startDate), [startDate]);
  const currentIdx = Math.max(
    0,
    windowMonths.findIndex((m) => m.key === monthKey)
  );
  const activeMonth = windowMonths[currentIdx] ?? windowMonths[0];

  const fullMoons = useMemo(
    () => getFullMoonsInMonth(activeMonth.year, activeMonth.monthIndex),
    [activeMonth.year, activeMonth.monthIndex]
  );
  const fullMoonSet = useMemo(
    () => new Set(fullMoons.map((fm) => fm.dateKey)),
    [fullMoons]
  );

  const dueCountByDate = useMemo(() => {
    const map = new Map<string, number>();
    const prefix = `${activeMonth.key}-`;
    for (const entry of money) {
      if (!entry.dueDate || !entry.dueDate.startsWith(prefix)) continue;
      if (getRemainingMinor(entry) <= 0) continue;
      map.set(entry.dueDate, (map.get(entry.dueDate) ?? 0) + 1);
    }
    return map;
  }, [money, activeMonth.key]);

  const cells = useMemo<Array<number | null>>(() => {
    const firstWeekday = new Date(
      activeMonth.year,
      activeMonth.monthIndex,
      1
    ).getDay();
    return [
      ...Array.from({ length: firstWeekday }, () => null),
      ...Array.from({ length: activeMonth.daysInCalendarMonth }, (_, i) => i + 1),
    ];
  }, [activeMonth.year, activeMonth.monthIndex, activeMonth.daysInCalendarMonth]);

  const canGoPrev = currentIdx > 0;
  const canGoNext = currentIdx < windowMonths.length - 1;

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <RansomTitle text={activeMonth.name} />
          <p className="font-hand text-xl text-[var(--text-muted)] mt-1">
            {activeMonth.year} · tap any day to open it in Today
          </p>
        </div>

        <div className="flex items-center gap-1.5 bg-[var(--bg-paper)] border border-[var(--border-paper)] rounded-lg p-1 shadow-sm">
          <button
            type="button"
            disabled={!canGoPrev}
            onClick={() => onChangeMonthKey(windowMonths[currentIdx - 1].key)}
            aria-label="Previous month"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-md hover:bg-[var(--bg-paper-alt)] disabled:opacity-35 disabled:cursor-not-allowed"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <span className="px-2 text-sm font-bold whitespace-nowrap tabular-nums">
            {activeMonth.name} {activeMonth.year}
          </span>
          <button
            type="button"
            disabled={!canGoNext}
            onClick={() => onChangeMonthKey(windowMonths[currentIdx + 1].key)}
            aria-label="Next month"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-md hover:bg-[var(--bg-paper-alt)] disabled:opacity-35 disabled:cursor-not-allowed"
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
              return (
                <div
                  key={`empty-${idx}`}
                  className="min-h-[56px] sm:min-h-[74px]"
                />
              );
            }
            const dateKey = `${activeMonth.key}-${pad2(dayNum)}`;
            const inWindow = dateKey >= startDate && dateKey <= endDate;
            const dayData = days[dateKey];
            const plansCount = dayData?.plans?.length ?? 0;
            const isFullMoon = fullMoonSet.has(dateKey);
            const moneyDueCount = dueCountByDate.get(dateKey) ?? 0;
            const isSelected = inWindow && selectedDate === dateKey;
            const dotCount = Math.min(plansCount, 4);

            return (
              <button
                key={dateKey}
                type="button"
                disabled={!inWindow}
                onClick={() => inWindow && onOpenDay(dateKey)}
                aria-label={`${activeMonth.name} ${dayNum}, ${activeMonth.year}${
                  !inWindow ? ", outside planner window" : ""
                }${inWindow && plansCount > 0 ? `, ${plansCount} plans` : ""}${
                  inWindow && moneyDueCount > 0 ? `, ${moneyDueCount} money due` : ""
                }${isFullMoon ? ", full moon" : ""}`}
                style={{
                  borderColor: isSelected
                    ? "var(--accent-primary)"
                    : "var(--border-paper)",
                  backgroundColor: isSelected
                    ? "var(--bg-paper-alt)"
                    : "transparent",
                }}
                className={`min-h-[56px] sm:min-h-[74px] p-1.5 sm:p-2 rounded-lg border flex flex-col justify-between items-start text-left ${
                  inWindow
                    ? "hover:bg-[var(--bg-paper-alt)]"
                    : "opacity-30 cursor-not-allowed"
                } ${isSelected ? "ring-2 ring-[var(--accent-primary)]" : ""}`}
              >
                <div className="w-full flex items-start justify-between gap-0.5">
                  <span className="text-xs sm:text-sm font-bold tabular-nums">
                    {dayNum}
                  </span>
                  {isFullMoon && (
                    <span
                      title="Full moon"
                      aria-hidden="true"
                      className="font-emoji text-xs sm:text-sm leading-none"
                    >
                      🌕
                    </span>
                  )}
                </div>

                {inWindow && (plansCount > 0 || moneyDueCount > 0) && (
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
                    {moneyDueCount > 0 && (
                      <span
                        aria-hidden="true"
                        data-money-due={moneyDueCount}
                        title={`${moneyDueCount} money due`}
                        className="w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-full border-2 border-[var(--text-primary)] bg-[#ff4fa3]"
                      />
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
                <span aria-hidden="true" className="font-emoji mr-1.5">
                  🌕
                </span>
                full moon:{" "}
                <span className="font-bold text-[var(--accent-secondary)]">
                  {fullMoons.map((fm) => fm.label).join(" · ")}
                </span>
              </>
            ) : (
              <span className="text-[var(--text-muted)]">
                no full moon in {activeMonth.name} in your local time zone
              </span>
            )}
          </p>
          <p className="text-xs text-[var(--text-muted)]">
            dots = scheduled plans · ringed dot = money due
          </p>
        </div>
      </WashiCard>
    </div>
  );
});
