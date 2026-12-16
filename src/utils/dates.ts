export const YEAR_2027 = 2027;
export const MIN_DATE_2027 = "2027-01-01";
export const MAX_DATE_2027 = "2027-12-31";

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

// Exact 2027 full moon UTC timestamps provided by user
const FULL_MOON_UTC_ISO = [
  "2027-01-22T12:17:00Z",
  "2027-02-20T23:24:00Z",
  "2027-03-22T10:44:00Z",
  "2027-04-20T22:27:00Z",
  "2027-05-20T10:59:00Z",
  "2027-06-19T00:44:00Z",
  "2027-07-18T15:45:00Z",
  "2027-08-17T07:28:00Z",
  "2027-09-15T23:04:00Z",
  "2027-10-15T13:47:00Z",
  "2027-11-14T03:26:00Z",
  "2027-12-13T16:09:00Z",
];

export function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

export function formatDateKey(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function parseDateKey(dateKey: string): Date {
  const [y, m, d] = dateKey.split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function getDefault2027Date(): string {
  const now = new Date();
  if (now.getFullYear() === YEAR_2027) {
    return formatDateKey(now);
  }
  return MIN_DATE_2027;
}

export function shiftDate2027(dateKey: string, deltaDays: number): string {
  const d = parseDateKey(dateKey);
  d.setDate(d.getDate() + deltaDays);
  const next = formatDateKey(d);
  if (next < MIN_DATE_2027) return MIN_DATE_2027;
  if (next > MAX_DATE_2027) return MAX_DATE_2027;
  return next;
}

export function getDayOfYear2027(dateKey: string): number {
  const d = parseDateKey(dateKey);
  const start = new Date(YEAR_2027, 0, 1);
  const diff = Math.round((d.getTime() - start.getTime()) / 86400000);
  return Math.max(1, Math.min(365, diff + 1));
}

export function getDaysInMonth2027(monthIndex: number): number {
  return new Date(YEAR_2027, monthIndex + 1, 0).getDate();
}

export function getWeekdayName(dateKey: string): string {
  return WEEKDAYS[parseDateKey(dateKey).getDay()];
}

export function formatReadableDate(dateKey: string): string {
  const d = parseDateKey(dateKey);
  return `${SHORT_MONTHS[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
}

export function getTimeGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "good morning";
  if (hour < 17) return "good afternoon";
  return "good evening";
}

export interface LocalFullMoon {
  dateKey: string;
  label: string; // e.g. "Fri, Jan 22"
}

export function getFullMoonsInMonth(monthIndex: number): LocalFullMoon[] {
  const result: LocalFullMoon[] = [];
  for (const iso of FULL_MOON_UTC_ISO) {
    const localDate = new Date(iso);
    if (localDate.getFullYear() === YEAR_2027 && localDate.getMonth() === monthIndex) {
      const dateKey = formatDateKey(localDate);
      const label = `${SHORT_WEEKDAYS[localDate.getDay()]}, ${SHORT_MONTHS[localDate.getMonth()]} ${localDate.getDate()}`;
      result.push({ dateKey, label });
    }
  }
  return result;
}

export function getDaysLeftFromToday(targetDateKey: string): number {
  const now = new Date();
  const todayLocal = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const target = parseDateKey(targetDateKey);
  return Math.round((target.getTime() - todayLocal.getTime()) / 86400000);
}

export function getWeekWindow(centerDateKey: string): string[] {
  const center = parseDateKey(centerDateKey);
  const list: string[] = [];
  for (let offset = -3; offset <= 3; offset++) {
    const d = new Date(center);
    d.setDate(center.getDate() + offset);
    if (d.getFullYear() === YEAR_2027) {
      list.push(formatDateKey(d));
    }
  }
  return list;
}
