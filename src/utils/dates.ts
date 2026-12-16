export const PLANNER_WINDOW_DAYS = 365;

const CUMULATIVE_DAYS_BEFORE_MONTH = [
  0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334,
];

export const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

export const SHORT_MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

export const WEEKDAYS = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

export const SHORT_WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

export function formatDateKey(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function getDaysInCalendarYear(year: number): 365 | 366 {
  return isLeapYear(year) ? 366 : 365;
}

/**
 * Compute the 1-based calendar day of the year strictly from local date parts
 * (YYYY-MM-DD), never timestamps, so time zones and DST cannot shift it.
 * Example: "2026-12-16" -> { dayOfYear: 350, daysInYear: 365 }.
 */
export function getCalendarDayOfYear(dateKey: string): {
  dayOfYear: number;
  daysInYear: 365 | 366;
} {
  const parts = dateKey.split("-");
  const year = Number(parts[0]);
  const month = Number(parts[1]); // 1..12
  const day = Number(parts[2]); // 1..31
  const leap = isLeapYear(year);
  const daysInYear: 365 | 366 = leap ? 366 : 365;
  const clampedMonth = Math.max(1, Math.min(12, Number.isFinite(month) ? month : 1));
  const clampedDay = Math.max(1, Math.min(31, Number.isFinite(day) ? day : 1));
  let dayOfYear = CUMULATIVE_DAYS_BEFORE_MONTH[clampedMonth - 1] + clampedDay;
  if (leap && clampedMonth > 2) {
    dayOfYear += 1;
  }
  return {
    dayOfYear: Math.min(daysInYear, dayOfYear),
    daysInYear,
  };
}

export function isValidDateKey(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const [y, m, d] = value.split("-").map(Number);
  if (m < 1 || m > 12 || d < 1 || d > 31) return false;
  const check = new Date(Date.UTC(y, m - 1, d));
  return (
    check.getUTCFullYear() === y &&
    check.getUTCMonth() === m - 1 &&
    check.getUTCDate() === d
  );
}

export function parseDateKey(dateKey: string): Date {
  const [y, m, d] = dateKey.split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

function toUtcDayMs(dateKey: string): number {
  const [y, m, d] = dateKey.split("-").map(Number);
  return Date.UTC(y, (m || 1) - 1, d || 1);
}

export function getTodayDateKey(): string {
  return formatDateKey(new Date());
}

/**
 * Quick "Jan 1" date: Jan 1 of the upcoming year in Nov/Dec (so late-year
 * setup jumps to the upcoming year), or Jan 1 of the current year otherwise.
 */
export function getQuickJan1DateKey(): string {
  const now = new Date();
  const year = now.getMonth() >= 10 ? now.getFullYear() + 1 : now.getFullYear();
  return `${year}-01-01`;
}

export function addDays(dateKey: string, deltaDays: number): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, (d || 1) + deltaDays));
  return `${dt.getUTCFullYear()}-${pad2(dt.getUTCMonth() + 1)}-${pad2(dt.getUTCDate())}`;
}

export function diffDays(fromKey: string, toKey: string): number {
  return Math.round((toUtcDayMs(toKey) - toUtcDayMs(fromKey)) / 86400000);
}

export function getWindowEndDate(startDate: string): string {
  return addDays(startDate, PLANNER_WINDOW_DAYS - 1);
}

export function isDateInWindow(dateKey: string, startDate: string): boolean {
  const endDate = getWindowEndDate(startDate);
  return dateKey >= startDate && dateKey <= endDate;
}

export function clampDateToWindow(dateKey: string, startDate: string): string {
  const endDate = getWindowEndDate(startDate);
  if (dateKey < startDate) return startDate;
  if (dateKey > endDate) return endDate;
  return dateKey;
}

export function getDefaultDateForWindow(startDate: string): string {
  const today = getTodayDateKey();
  return isDateInWindow(today, startDate) ? today : startDate;
}

export function shiftDateInWindow(
  dateKey: string,
  deltaDays: number,
  startDate: string
): string {
  return clampDateToWindow(addDays(dateKey, deltaDays), startDate);
}

export function getDaysInMonth(year: number, monthIndex: number): number {
  return new Date(year, monthIndex + 1, 0).getDate();
}

export function getMonthKey(dateKey: string): string {
  return dateKey.slice(0, 7); // YYYY-MM
}

/**
 * Returns the display year label for the 365-day window, e.g. "2027" when it
 * stays within one calendar year, or "2027-28" when it crosses into the next.
 */
export function formatYearLabel(startDate: string): string {
  const startYear = Number(startDate.slice(0, 4));
  const endYear = Number(getWindowEndDate(startDate).slice(0, 4));
  if (startYear === endYear) {
    return String(startYear);
  }
  return `${startYear}-${String(endYear).slice(-2)}`;
}

export interface WindowMonth {
  year: number;
  monthIndex: number; // 0..11
  key: string; // YYYY-MM
  name: string;
  shortName: string;
  /** Short label with 2-digit year when the window spans two calendar years */
  shortLabel: string;
  daysInCalendarMonth: number;
  firstDayInWindow: number; // 1..31
  lastDayInWindow: number; // 1..31
  windowDayCount: number;
}

export function getWindowMonths(startDate: string): WindowMonth[] {
  const endDate = getWindowEndDate(startDate);
  const startYear = Number(startDate.slice(0, 4));
  const startMonth = Number(startDate.slice(5, 7)) - 1;
  const startDay = Number(startDate.slice(8, 10));

  const endYear = Number(endDate.slice(0, 4));
  const endMonth = Number(endDate.slice(5, 7)) - 1;
  const endDay = Number(endDate.slice(8, 10));

  const crossesYear = startYear !== endYear;
  const months: WindowMonth[] = [];

  let y = startYear;
  let m = startMonth;

  while (y < endYear || (y === endYear && m <= endMonth)) {
    const dim = getDaysInMonth(y, m);
    const isFirst = y === startYear && m === startMonth;
    const isLast = y === endYear && m === endMonth;
    const firstDayInWindow = isFirst ? startDay : 1;
    const lastDayInWindow = isLast ? endDay : dim;
    const shortName = SHORT_MONTHS[m];

    months.push({
      year: y,
      monthIndex: m,
      key: `${y}-${pad2(m + 1)}`,
      name: MONTH_NAMES[m],
      shortName,
      shortLabel: crossesYear ? `${shortName} '${String(y).slice(-2)}` : shortName,
      daysInCalendarMonth: dim,
      firstDayInWindow,
      lastDayInWindow,
      windowDayCount: lastDayInWindow - firstDayInWindow + 1,
    });

    m += 1;
    if (m > 11) {
      m = 0;
      y += 1;
    }
  }

  return months;
}

export function getWeekdayName(dateKey: string): string {
  return WEEKDAYS[parseDateKey(dateKey).getDay()];
}

export function formatReadableDate(dateKey: string): string {
  const d = parseDateKey(dateKey);
  return `${SHORT_MONTHS[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
}

/**
 * Greeting from device local hour:
 * 5:00–11:59 -> "good morning"
 * 12:00–16:59 -> "good afternoon"
 * 17:00–4:59 -> "good evening"
 */
export function getTimeGreeting(date: Date = new Date()): string {
  const hour = date.getHours();
  if (hour >= 5 && hour < 12) return "good morning";
  if (hour >= 12 && hour < 17) return "good afternoon";
  return "good evening";
}

export function getMsUntilNextHour(now: Date = new Date()): number {
  const elapsedInHour =
    now.getMinutes() * 60_000 + now.getSeconds() * 1000 + now.getMilliseconds();
  return Math.max(250, 3_600_000 - elapsedInHour + 50);
}

export function getDaysLeftFromToday(targetDateKey: string): number {
  return diffDays(getTodayDateKey(), targetDateKey);
}
