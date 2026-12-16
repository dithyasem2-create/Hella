import React from "react";
import { PlannerState } from "../types";
import { MONTH_NAMES, pad2, SHORT_MONTHS, YEAR_2027 } from "../utils/dates";
import { RansomTitle } from "../components/RansomTitle";
import { WashiCard } from "../components/WashiCard";

interface WrappedPageProps {
  state: PlannerState;
  onChangeThemeFor2027: (text: string) => void;
}

export const WrappedPage: React.FC<WrappedPageProps> = ({
  state,
  onChangeThemeFor2027,
}) => {
  const dayEntries = Object.entries(state.days);

  const totalPlans = dayEntries.reduce(
    (sum, [, d]) => sum + (d.plans?.length ?? 0),
    0
  );
  const totalTodosDone = dayEntries.reduce(
    (sum, [, d]) => sum + (d.todos?.filter((t) => t.done).length ?? 0),
    0
  );
  const totalDiaryDays = dayEntries.filter(
    ([, d]) => d.diary && d.diary.trim().length > 0
  ).length;
  const totalHabitTicks = state.habits.reduce(
    (sum, h) => sum + Object.values(h.checks).filter(Boolean).length,
    0
  );
  const totalGoalsDone = state.goals.filter((g) => g.done).length;
  const totalCheckins = dayEntries.filter(([, d]) => {
    const c = d.checkin;
    return Boolean(c?.mood) || typeof c?.sleepHours === "number" || (c?.waterCups ?? 0) > 0;
  }).length;
  const totalDrawerSaves = state.drawer.length;

  const stats = [
    { label: "plans", value: totalPlans },
    { label: "to-dos done", value: totalTodosDone },
    { label: "diary days", value: totalDiaryDays },
    { label: "habit ticks", value: totalHabitTicks },
    { label: "goals done", value: totalGoalsDone },
    { label: "check-ins", value: totalCheckins },
    { label: "drawer saves", value: totalDrawerSaves },
  ];

  const monthlySummary = MONTH_NAMES.map((name, mIdx) => {
    const prefix = `${YEAR_2027}-${pad2(mIdx + 1)}-`;
    let plans = 0;
    let todosDone = 0;
    let diaryDays = 0;
    let checkins = 0;

    for (const [dateKey, d] of dayEntries) {
      if (!dateKey.startsWith(prefix)) continue;
      plans += d.plans?.length ?? 0;
      todosDone += d.todos?.filter((t) => t.done).length ?? 0;
      if (d.diary && d.diary.trim().length > 0) diaryDays += 1;
      const c = d.checkin;
      if (Boolean(c?.mood) || typeof c?.sleepHours === "number" || (c?.waterCups ?? 0) > 0) {
        checkins += 1;
      }
    }

    const habitTicks = state.habits.reduce(
      (sum, h) =>
        sum +
        Object.keys(h.checks).filter((k) => k.startsWith(prefix) && h.checks[k])
          .length,
      0
    );

    return {
      name,
      short: SHORT_MONTHS[mIdx],
      plans,
      todosDone,
      diaryDays,
      habitTicks,
      checkins,
    };
  });

  return (
    <div className="space-y-6">
      <header>
        <RansomTitle text="Wrapped" />
        <p className="font-hand text-xl text-[var(--text-muted)] mt-1">
          your 2027 story in numbers and moments
        </p>
      </header>

      {/* Editable theme for 2027 */}
      <WashiCard
        title="theme for 2027"
        subtitle="a word, phrase, or intention for the year"
        tapeColor="pink"
        tapeTilt="left"
      >
        <input
          type="text"
          value={state.themeFor2027}
          onChange={(e) => onChangeThemeFor2027(e.target.value)}
          placeholder="e.g. softer mornings, bold experiments..."
          aria-label="Theme for 2027"
          className="font-hand text-2xl sm:text-3xl w-full min-h-[52px] px-3 py-2 rounded-md bg-[var(--input-bg)] border border-[var(--border-paper)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)]/55"
        />
      </WashiCard>

      {/* Computed Totals */}
      <WashiCard
        title="2027 totals"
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
              <p className="text-xs text-[var(--text-muted)] mt-1.5">{s.label}</p>
            </div>
          ))}
        </div>
      </WashiCard>

      {/* Month-by-month summary */}
      <WashiCard
        title="month-by-month summary"
        subtitle="your 2027 logbook"
        tapeColor="lavender"
        tapeTilt="center"
      >
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[460px]">
            <thead>
              <tr className="border-b border-[var(--border-paper)] text-xs text-[var(--text-muted)]">
                <th className="py-2 pr-3 font-normal">month</th>
                <th className="py-2 px-2 text-right font-normal">plans</th>
                <th className="py-2 px-2 text-right font-normal">to-dos done</th>
                <th className="py-2 px-2 text-right font-normal">diary days</th>
                <th className="py-2 px-2 text-right font-normal">habit ticks</th>
                <th className="py-2 pl-2 text-right font-normal">check-ins</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-paper)] text-sm">
              {monthlySummary.map((m) => (
                <tr key={m.name}>
                  <td className="py-2.5 pr-3 font-bold">{m.short}</td>
                  <td className="py-2.5 px-2 text-right tabular-nums">{m.plans}</td>
                  <td className="py-2.5 px-2 text-right tabular-nums">{m.todosDone}</td>
                  <td className="py-2.5 px-2 text-right tabular-nums">{m.diaryDays}</td>
                  <td className="py-2.5 px-2 text-right tabular-nums">{m.habitTicks}</td>
                  <td className="py-2.5 pl-2 text-right tabular-nums">{m.checkins}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </WashiCard>
    </div>
  );
};
