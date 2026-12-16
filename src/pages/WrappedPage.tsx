import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Wallet } from "lucide-react";
import { CurrencyCode, DayData, Habit, MoneyEntry, YearGoal } from "../types";
import { getWindowEndDate, WindowMonth } from "../utils/dates";
import { computeMoneyTotals, formatMoney } from "../utils/money";
import { RansomTitle } from "../components/RansomTitle";
import { WashiCard } from "../components/WashiCard";

interface WrappedPageProps {
  startDate: string;
  yearLabel: string;
  windowMonths: WindowMonth[];
  days: Record<string, DayData>;
  habits: Habit[];
  goals: YearGoal[];
  drawerCount: number;
  money: MoneyEntry[];
  currency: CurrencyCode;
  yearTheme: string;
  onChangeYearTheme: (text: string) => void;
}

const INPUT_DEBOUNCE_MS = 180;

const YearThemeCard: React.FC<{
  yearLabel: string;
  yearTheme: string;
  onChangeYearTheme: (text: string) => void;
}> = memo(({ yearLabel, yearTheme, onChangeYearTheme }) => {
  const [draft, setDraft] = useState(yearTheme);
  const draftRef = useRef(draft);
  draftRef.current = draft;
  const committedRef = useRef(yearTheme);
  const timerRef = useRef<number | null>(null);
  const callbackRef = useRef(onChangeYearTheme);
  callbackRef.current = onChangeYearTheme;

  useEffect(() => {
    if (yearTheme !== committedRef.current) {
      committedRef.current = yearTheme;
      setDraft(yearTheme);
    }
  }, [yearTheme]);

  const flush = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (draftRef.current !== committedRef.current) {
      committedRef.current = draftRef.current;
      callbackRef.current(draftRef.current);
    }
  }, []);

  useEffect(() => flush, [flush]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setDraft(val);
    draftRef.current = val;
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
    }
    timerRef.current = window.setTimeout(flush, INPUT_DEBOUNCE_MS);
  };

  return (
    <WashiCard
      title={`theme for ${yearLabel}`}
      subtitle="a word, phrase, or intention for the year"
      tapeColor="pink"
      tapeTilt="left"
    >
      <input
        type="text"
        value={draft}
        onChange={handleChange}
        onBlur={flush}
        placeholder="e.g. softer mornings, bold experiments..."
        aria-label={`Theme for ${yearLabel}`}
        className="font-hand text-2xl sm:text-3xl w-full min-h-[52px] px-3 py-2 rounded-md bg-[var(--input-bg)] border border-[var(--border-paper)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)]/55"
      />
    </WashiCard>
  );
});

export const WrappedPage: React.FC<WrappedPageProps> = memo(
  ({
    startDate,
    yearLabel,
    windowMonths,
    days,
    habits,
    goals,
    drawerCount,
    money,
    currency,
    yearTheme,
    onChangeYearTheme,
  }) => {
    const moneyTotals = useMemo(() => computeMoneyTotals(money), [money]);
    const { stats, monthlySummary } = useMemo(() => {
      const endDate = getWindowEndDate(startDate);
      const buckets = new Map<
        string,
        {
          plans: number;
          todosDone: number;
          diaryDays: number;
          habitTicks: number;
          checkins: number;
        }
      >();
      for (const wm of windowMonths) {
        buckets.set(wm.key, {
          plans: 0,
          todosDone: 0,
          diaryDays: 0,
          habitTicks: 0,
          checkins: 0,
        });
      }

      let totalPlans = 0;
      let totalTodosDone = 0;
      let totalDiaryDays = 0;
      let totalCheckins = 0;

      for (const [dateKey, d] of Object.entries(days)) {
        if (dateKey < startDate || dateKey > endDate) continue;
        const plans = d.plans?.length ?? 0;
        let todosDone = 0;
        if (d.todos) {
          for (const t of d.todos) {
            if (t.done) todosDone += 1;
          }
        }
        const hasDiary = Boolean(d.diary && d.diary.trim().length > 0);
        const c = d.checkin;
        const hasCheckin =
          Boolean(c?.mood) ||
          typeof c?.sleepHours === "number" ||
          (c?.waterCups ?? 0) > 0;

        totalPlans += plans;
        totalTodosDone += todosDone;
        if (hasDiary) totalDiaryDays += 1;
        if (hasCheckin) totalCheckins += 1;

        const bucket = buckets.get(dateKey.slice(0, 7));
        if (bucket) {
          bucket.plans += plans;
          bucket.todosDone += todosDone;
          if (hasDiary) bucket.diaryDays += 1;
          if (hasCheckin) bucket.checkins += 1;
        }
      }

      let totalHabitTicks = 0;
      for (const h of habits) {
        for (const [dk, checked] of Object.entries(h.checks)) {
          if (!checked || dk < startDate || dk > endDate) continue;
          totalHabitTicks += 1;
          const bucket = buckets.get(dk.slice(0, 7));
          if (bucket) bucket.habitTicks += 1;
        }
      }

      let totalGoalsDone = 0;
      for (const g of goals) {
        if (g.done) totalGoalsDone += 1;
      }

      const computedStats = [
        { label: "plans", value: totalPlans },
        { label: "to-dos done", value: totalTodosDone },
        { label: "diary days", value: totalDiaryDays },
        { label: "habit ticks", value: totalHabitTicks },
        { label: "goals done", value: totalGoalsDone },
        { label: "check-ins", value: totalCheckins },
        { label: "drawer saves", value: drawerCount },
      ];

      const computedMonthly = windowMonths.map((wm) => {
        const b = buckets.get(wm.key)!;
        return {
          key: wm.key,
          label: wm.shortLabel,
          plans: b.plans,
          todosDone: b.todosDone,
          diaryDays: b.diaryDays,
          habitTicks: b.habitTicks,
          checkins: b.checkins,
        };
      });

      return { stats: computedStats, monthlySummary: computedMonthly };
    }, [startDate, windowMonths, days, habits, goals, drawerCount]);

    return (
      <div className="space-y-6">
        <header>
          <RansomTitle text="Wrapped" />
          <p className="font-hand text-xl text-[var(--text-muted)] mt-1">
            your {yearLabel} story in numbers and moments
          </p>
        </header>

        <YearThemeCard
          yearLabel={yearLabel}
          yearTheme={yearTheme}
          onChangeYearTheme={onChangeYearTheme}
        />

        {/* Computed Totals */}
        <WashiCard
          title={`${yearLabel} totals`}
          subtitle="computed live from your pages"
          tapeColor="purple"
          tapeTilt="right"
        >
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
            {stats.map((s) => (
              <div
                key={s.label}
                className="p-3 rounded-lg bg-[var(--bg-paper-alt)] border border-[var(--border-paper)] text-center"
              >
                <p className="font-hand text-3xl sm:text-4xl font-bold text-[var(--accent-primary)] tabular-nums leading-none">
                  {s.value}
                </p>
                <p className="text-xs text-[var(--text-muted)] mt-1.5">
                  {s.label}
                </p>
              </div>
            ))}
          </div>
          <div
            data-testid="wrapped-money-line"
            className="mt-4 pt-3 border-t border-[var(--border-paper)] flex flex-wrap items-center gap-x-3 gap-y-1 text-sm tabular-nums"
          >
            <span className="inline-flex items-center gap-1.5 font-bold text-[var(--text-primary)]">
              <Wallet className="w-4 h-4 text-[var(--accent-primary)] shrink-0" aria-hidden="true" />
              <span>Money:</span>
            </span>
            <span className="text-[var(--text-muted)]">
              received{" "}
              <strong className="text-[var(--text-primary)]">
                {formatMoney(moneyTotals.totalReceived, currency)}
              </strong>{" "}
              · paid{" "}
              <strong className="text-[var(--text-primary)]">
                {formatMoney(moneyTotals.totalPaid, currency)}
              </strong>{" "}
              ·{" "}
              <strong className="text-[var(--text-primary)]">
                {moneyTotals.settledCount}
              </strong>{" "}
              settled
            </span>
          </div>
        </WashiCard>

        {/* Month-by-month summary */}
        <WashiCard
          title="month-by-month summary"
          subtitle={`your ${yearLabel} logbook`}
          tapeColor="lavender"
          tapeTilt="center"
        >
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[460px]">
              <thead>
                <tr className="border-b border-[var(--border-paper)] text-xs text-[var(--text-muted)]">
                  <th className="py-2 pr-3 font-normal">month</th>
                  <th className="py-2 px-2 text-right font-normal">plans</th>
                  <th className="py-2 px-2 text-right font-normal">
                    to-dos done
                  </th>
                  <th className="py-2 px-2 text-right font-normal">diary days</th>
                  <th className="py-2 px-2 text-right font-normal">
                    habit ticks
                  </th>
                  <th className="py-2 pl-2 text-right font-normal">check-ins</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-paper)] text-sm">
                {monthlySummary.map((m) => (
                  <tr key={m.key}>
                    <td className="py-2.5 pr-3 font-bold whitespace-nowrap tabular-nums">
                      {m.label}
                    </td>
                    <td className="py-2.5 px-2 text-right tabular-nums">
                      {m.plans}
                    </td>
                    <td className="py-2.5 px-2 text-right tabular-nums">
                      {m.todosDone}
                    </td>
                    <td className="py-2.5 px-2 text-right tabular-nums">
                      {m.diaryDays}
                    </td>
                    <td className="py-2.5 px-2 text-right tabular-nums">
                      {m.habitTicks}
                    </td>
                    <td className="py-2.5 pl-2 text-right tabular-nums">
                      {m.checkins}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </WashiCard>
      </div>
    );
  }
);
