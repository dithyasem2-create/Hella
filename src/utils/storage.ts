import {
  CountdownItem,
  CurrencyCode,
  DayData,
  DrawerCategory,
  DrawerItem,
  Habit,
  ListEntry,
  ListKey,
  MoneyDirection,
  MoneyEntry,
  MoneyPayment,
  MoodValue,
  PageId,
  PlacedSticker,
  PlannerState,
  ThemeName,
  YearGoal,
} from "../types";
import { getTodayDateKey, isValidDateKey } from "./dates";
import { cleanPersonName, MAX_MONEY_MINOR, VALID_CURRENCY_CODES } from "./money";

const LEGACY_STORAGE_KEY = "dear-me-2027-planner-v1";
const LAST_SAVED_KEY = "dear-me-2027-last-saved-v1";
const RECENT_EMOJIS_KEY = "dear-me-recent-emojis-v1";

const V2_META_KEY = "dear-me-v2:meta";
const V2_GOALS_KEY = "dear-me-v2:goals";
const V2_HABITS_KEY = "dear-me-v2:habits";
const V2_DRAWER_KEY = "dear-me-v2:drawer";
const V2_COUNTDOWNS_KEY = "dear-me-v2:countdowns";
const V2_MONEY_KEY = "dear-me-v2:money";
const V2_DAYS_INDEX_KEY = "dear-me-v2:days-index";
const V2_DAY_PREFIX = "dear-me-v2:day:";
const v2ListKey = (key: ListKey) => `dear-me-v2:list:${key}`;
const v2StickerKey = (page: PageId) => `dear-me-v2:stickers:${page}`;
const v2DayKey = (dateKey: string) => `${V2_DAY_PREFIX}${dateKey}`;

export const MAX_RECENT_EMOJIS = 24;

export const ALL_LIST_KEYS: ListKey[] = [
  "morning routine",
  "night routine",
  "self-care",
  "reading list",
  "wish list",
  "groceries",
  "travel",
  "workouts",
  "brain dump",
];

const ALL_PAGE_IDS: PageId[] = [
  "today",
  "month",
  "year",
  "track",
  "lists",
  "hella",
  "money",
  "drawer",
  "wrapped",
  "countdowns",
];

const VALID_MOODS = new Set<MoodValue>(["great", "good", "okay", "low", "rough"]);
const VALID_THEMES = new Set<ThemeName>(["midnight", "lilac", "bubblegum"]);
const VALID_DRAWER_CATS = new Set<DrawerCategory>([
  "thought",
  "quote",
  "link",
  "song",
  "place",
  "want to buy",
  "recipe",
  "ticket",
]);

function safeGetItem(key: string): string | null {
  try {
    if (typeof window === "undefined" || !window.localStorage) return null;
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSetItem(key: string, value: string): boolean {
  try {
    if (typeof window === "undefined" || !window.localStorage) return false;
    window.localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

function safeRemoveItem(key: string): void {
  try {
    if (typeof window === "undefined" || !window.localStorage) return;
    window.localStorage.removeItem(key);
  } catch {
    // Ignore storage removal errors
  }
}

function safeWriteJson(key: string, value: unknown): boolean {
  try {
    return safeSetItem(key, JSON.stringify(value));
  } catch {
    return false;
  }
}

function safeReadJson(key: string): { ok: true; value: unknown } | { ok: false } {
  const raw = safeGetItem(key);
  if (raw === null) return { ok: false };
  try {
    return { ok: true, value: JSON.parse(raw) as unknown };
  } catch {
    return { ok: false };
  }
}

export function createEmptyDay(): DayData {
  return {
    plans: [],
    moves: [
      { id: "m1", text: "", done: false },
      { id: "m2", text: "", done: false },
      { id: "m3", text: "", done: false },
    ],
    todos: [],
    checkin: {
      waterCups: 0,
    },
    diary: "",
  };
}

export function createDefaultState(): PlannerState {
  return {
    userName: "friend",
    themeFor2027: "",
    days: {},
    goals: [],
    habits: [
      { id: "h-water", name: "drink water", checks: {} },
      { id: "h-move", name: "move my body", checks: {} },
      { id: "h-read", name: "read 10 pages", checks: {} },
    ],
    lists: {
      "morning routine": [],
      "night routine": [],
      "self-care": [],
      "reading list": [],
      "wish list": [],
      groceries: [],
      travel: [],
      workouts: [],
      "brain dump": [],
    },
    drawer: [],
    countdowns: [],
    money: [],
    stickers: {
      today: [],
      month: [],
      year: [],
      track: [],
      lists: [],
      hella: [],
      money: [],
      drawer: [],
      wrapped: [],
      countdowns: [],
    },
  };
}

export function getSystemDefaultTheme(): ThemeName {
  try {
    if (typeof window !== "undefined" && window.matchMedia) {
      return window.matchMedia("(prefers-color-scheme: dark)").matches
        ? "midnight"
        : "lilac";
    }
  } catch {
    // Ignore media query errors
  }
  return "midnight";
}

function isPlainObject(val: unknown): val is Record<string, unknown> {
  return typeof val === "object" && val !== null && !Array.isArray(val);
}

function sanitizeDayData(raw: unknown): DayData {
  const empty = createEmptyDay();
  if (!isPlainObject(raw)) return empty;

  const plans = Array.isArray(raw.plans)
    ? raw.plans
        .filter((p): p is Record<string, unknown> => isPlainObject(p) && typeof p.text === "string")
        .map((p) => ({
          id: typeof p.id === "string" ? p.id : makeId("plan"),
          text: p.text as string,
          time: typeof p.time === "string" && p.time.trim() ? p.time : undefined,
          done: Boolean(p.done),
        }))
    : [];

  const rawMoves = Array.isArray(raw.moves) ? raw.moves : [];
  const moves: DayData["moves"] = [0, 1, 2].map((i) => {
    const m = rawMoves[i];
    if (isPlainObject(m)) {
      return {
        id: typeof m.id === "string" ? m.id : `m${i + 1}`,
        text: typeof m.text === "string" ? m.text : "",
        done: Boolean(m.done),
      };
    }
    return empty.moves[i];
  }) as DayData["moves"];

  const todos = Array.isArray(raw.todos)
    ? raw.todos
        .filter((t): t is Record<string, unknown> => isPlainObject(t) && typeof t.text === "string")
        .map((t) => ({
          id: typeof t.id === "string" ? t.id : makeId("todo"),
          text: t.text as string,
          done: Boolean(t.done),
        }))
    : [];

  const rawCheckin = isPlainObject(raw.checkin) ? raw.checkin : {};
  const mood =
    typeof rawCheckin.mood === "string" && VALID_MOODS.has(rawCheckin.mood as MoodValue)
      ? (rawCheckin.mood as MoodValue)
      : undefined;
  const sleepHours =
    typeof rawCheckin.sleepHours === "number" && Number.isFinite(rawCheckin.sleepHours)
      ? Math.max(0, Math.min(24, rawCheckin.sleepHours))
      : undefined;
  const waterCups =
    typeof rawCheckin.waterCups === "number" && Number.isFinite(rawCheckin.waterCups)
      ? Math.max(0, Math.min(8, Math.round(rawCheckin.waterCups)))
      : 0;

  return {
    plans,
    moves,
    todos,
    checkin: { mood, sleepHours, waterCups },
    diary: typeof raw.diary === "string" ? raw.diary : "",
  };
}

function sanitizeGoals(raw: unknown, fallback: YearGoal[]): YearGoal[] {
  if (!Array.isArray(raw)) return fallback;
  return raw
    .filter((g): g is Record<string, unknown> => isPlainObject(g) && typeof g.text === "string")
    .map((g) => ({
      id: typeof g.id === "string" ? g.id : makeId("goal"),
      text: g.text as string,
      done: Boolean(g.done),
    }));
}

function sanitizeHabits(raw: unknown, fallback: Habit[]): Habit[] {
  if (!Array.isArray(raw)) return fallback;
  return raw
    .filter((h): h is Record<string, unknown> => isPlainObject(h) && typeof h.name === "string")
    .map((h) => {
      const checks: Record<string, boolean> = {};
      if (isPlainObject(h.checks)) {
        for (const [ck, cv] of Object.entries(h.checks)) {
          if (cv === true) checks[ck] = true;
        }
      }
      return {
        id: typeof h.id === "string" ? h.id : makeId("habit"),
        name: h.name as string,
        checks,
      };
    });
}

function sanitizeListEntries(raw: unknown): ListEntry[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is Record<string, unknown> => isPlainObject(item) && typeof item.text === "string")
    .map((item) => ({
      id: typeof item.id === "string" ? item.id : makeId("list"),
      text: item.text as string,
      done: Boolean(item.done),
    }));
}

function sanitizeDrawer(raw: unknown, fallback: DrawerItem[]): DrawerItem[] {
  if (!Array.isArray(raw)) return fallback;
  return raw
    .filter((d): d is Record<string, unknown> => isPlainObject(d) && typeof d.title === "string")
    .map((d) => ({
      id: typeof d.id === "string" ? d.id : makeId("drawer"),
      category:
        typeof d.category === "string" && VALID_DRAWER_CATS.has(d.category as DrawerCategory)
          ? (d.category as DrawerCategory)
          : "thought",
      title: d.title as string,
      detail: typeof d.detail === "string" && d.detail ? d.detail : undefined,
      createdAt:
        typeof d.createdAt === "number" && Number.isFinite(d.createdAt)
          ? d.createdAt
          : Date.now(),
    }));
}

function sanitizeCountdowns(raw: unknown, fallback: CountdownItem[]): CountdownItem[] {
  if (!Array.isArray(raw)) return fallback;
  return raw
    .filter(
      (c): c is Record<string, unknown> =>
        isPlainObject(c) && typeof c.name === "string" && typeof c.date === "string"
    )
    .map((c) => ({
      id: typeof c.id === "string" ? c.id : makeId("cd"),
      name: c.name as string,
      date: c.date as string,
    }));
}

function sanitizeMoneyPayments(raw: unknown): MoneyPayment[] {
  if (!Array.isArray(raw)) return [];
  const fallbackDate = getTodayDateKey();
  const out: MoneyPayment[] = [];
  for (const item of raw) {
    if (!isPlainObject(item)) continue;
    const amt =
      typeof item.amountMinor === "number" && Number.isFinite(item.amountMinor)
        ? Math.trunc(item.amountMinor)
        : 0;
    if (amt <= 0 || amt > MAX_MONEY_MINOR) continue;
    const date = isValidDateKey(item.date) ? item.date : fallbackDate;
    const createdAt =
      typeof item.createdAt === "number" && Number.isFinite(item.createdAt)
        ? item.createdAt
        : Date.now();
    out.push({
      id: typeof item.id === "string" && item.id ? item.id : makeId("pay"),
      amountMinor: amt,
      date,
      createdAt,
    });
  }
  return out;
}

function sanitizeMoneyEntries(raw: unknown, fallback: MoneyEntry[]): MoneyEntry[] {
  if (!Array.isArray(raw)) return fallback;
  const fallbackDate = getTodayDateKey();
  const out: MoneyEntry[] = [];
  for (const item of raw) {
    if (!isPlainObject(item)) continue;
    const direction: MoneyDirection | null =
      item.direction === "receive" || item.direction === "give"
        ? item.direction
        : null;
    if (!direction) continue;
    const person = typeof item.person === "string" ? cleanPersonName(item.person) : "";
    if (!person) continue;
    const amountMinor =
      typeof item.amountMinor === "number" && Number.isFinite(item.amountMinor)
        ? Math.trunc(item.amountMinor)
        : 0;
    if (amountMinor <= 0 || amountMinor > MAX_MONEY_MINOR) continue;
    const date = isValidDateKey(item.date) ? item.date : fallbackDate;
    const dueDate = isValidDateKey(item.dueDate) ? item.dueDate : undefined;
    const note = typeof item.note === "string" ? item.note.trim().slice(0, 300) : "";
    const payments = sanitizeMoneyPayments(item.payments);
    const paidSum = payments.reduce((sum, p) => sum + p.amountMinor, 0);
    const settled = Boolean(item.settled) || paidSum >= amountMinor;
    const settledAt =
      settled && isValidDateKey(item.settledAt)
        ? item.settledAt
        : settled
          ? payments[payments.length - 1]?.date ?? date
          : undefined;
    const createdAt =
      typeof item.createdAt === "number" && Number.isFinite(item.createdAt)
        ? item.createdAt
        : Date.now();
    out.push({
      id: typeof item.id === "string" && item.id ? item.id : makeId("mon"),
      direction,
      person: person.slice(0, 80),
      amountMinor,
      note,
      date,
      dueDate,
      payments,
      settled,
      settledAt,
      createdAt,
    });
  }
  return out;
}

function sanitizeStickerList(raw: unknown): PlacedSticker[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((s): s is Record<string, unknown> => isPlainObject(s) && typeof s.emoji === "string")
    .map((s) => ({
      id: typeof s.id === "string" ? s.id : makeId("stk"),
      emoji: s.emoji as string,
      x: typeof s.x === "number" && Number.isFinite(s.x) ? Math.max(-5, Math.min(95, s.x)) : 40,
      y: typeof s.y === "number" && Number.isFinite(s.y) ? Math.max(4, s.y) : 80,
      size:
        typeof s.size === "number" && Number.isFinite(s.size)
          ? Math.max(24, Math.min(220, Math.round(s.size)))
          : 52,
      rotation:
        typeof s.rotation === "number" && Number.isFinite(s.rotation)
          ? s.rotation
          : 0,
    }));
}

function sanitizeMeta(raw: unknown): {
  theme?: ThemeName;
  startDate?: string;
  currency?: CurrencyCode;
  userName: string;
  themeFor2027: string;
} {
  if (!isPlainObject(raw)) {
    return { userName: "friend", themeFor2027: "" };
  }
  const theme =
    typeof raw.theme === "string" && VALID_THEMES.has(raw.theme as ThemeName)
      ? (raw.theme as ThemeName)
      : undefined;
  const startDate = isValidDateKey(raw.startDate) ? raw.startDate : undefined;
  const currency =
    typeof raw.currency === "string" &&
    VALID_CURRENCY_CODES.has(raw.currency as CurrencyCode)
      ? (raw.currency as CurrencyCode)
      : undefined;
  const userName =
    typeof raw.userName === "string" && raw.userName.trim() ? raw.userName : "friend";
  const themeFor2027 = typeof raw.themeFor2027 === "string" ? raw.themeFor2027 : "";
  return { theme, startDate, currency, userName, themeFor2027 };
}

export function sanitizePlannerState(raw: unknown): PlannerState {
  const defaults = createDefaultState();
  if (!isPlainObject(raw)) return defaults;

  const meta = sanitizeMeta(raw);

  const days: Record<string, DayData> = {};
  if (isPlainObject(raw.days)) {
    for (const [k, v] of Object.entries(raw.days)) {
      if (typeof k === "string" && isValidDateKey(k)) {
        try {
          days[k] = sanitizeDayData(v);
        } catch {
          // Skip corrupted day record without crashing
        }
      }
    }
  }

  const lists: Record<ListKey, ListEntry[]> = { ...defaults.lists };
  if (isPlainObject(raw.lists)) {
    for (const key of ALL_LIST_KEYS) {
      if (key in raw.lists) {
        lists[key] = sanitizeListEntries(raw.lists[key]);
      }
    }
  }

  const stickers: Record<PageId, PlacedSticker[]> = { ...defaults.stickers };
  if (isPlainObject(raw.stickers)) {
    for (const pid of ALL_PAGE_IDS) {
      if (pid in raw.stickers) {
        stickers[pid] = sanitizeStickerList(raw.stickers[pid]);
      }
    }
  }

  return {
    theme: meta.theme,
    startDate: meta.startDate,
    currency: meta.currency,
    userName: meta.userName,
    themeFor2027: meta.themeFor2027,
    days,
    goals: sanitizeGoals(raw.goals, defaults.goals),
    habits: sanitizeHabits(raw.habits, defaults.habits),
    lists,
    drawer: sanitizeDrawer(raw.drawer, defaults.drawer),
    countdowns: sanitizeCountdowns(raw.countdowns, defaults.countdowns),
    money: sanitizeMoneyEntries(raw.money, defaults.money),
    stickers,
  };
}

// Tracks the exact state references currently persisted in v2 localStorage slices
// so subsequent saves serialize and write ONLY changed slices.
let lastPersistedState: PlannerState | null = null;
let knownStoredDayKeys = new Set<string>();

function discoverStoredDayKeys(): string[] {
  const indexRead = safeReadJson(V2_DAYS_INDEX_KEY);
  if (indexRead.ok && Array.isArray(indexRead.value)) {
    return indexRead.value.filter(
      (k): k is string => typeof k === "string" && isValidDateKey(k)
    );
  }
  // Fallback scan only when index key is missing or corrupted
  const keys: string[] = [];
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      for (let i = 0; i < window.localStorage.length; i++) {
        const k = window.localStorage.key(i);
        if (k && k.startsWith(V2_DAY_PREFIX)) {
          const dk = k.slice(V2_DAY_PREFIX.length);
          if (isValidDateKey(dk)) keys.push(dk);
        }
      }
    }
  } catch {
    // Ignore scan failure
  }
  return keys;
}

function loadV2State(): PlannerState | null {
  const rawMeta = safeGetItem(V2_META_KEY);
  if (rawMeta === null) return null;

  const defaults = createDefaultState();
  const metaRead = safeReadJson(V2_META_KEY);
  const meta = metaRead.ok ? sanitizeMeta(metaRead.value) : sanitizeMeta(null);

  const goalsRead = safeReadJson(V2_GOALS_KEY);
  const habitsRead = safeReadJson(V2_HABITS_KEY);
  const drawerRead = safeReadJson(V2_DRAWER_KEY);
  const countdownsRead = safeReadJson(V2_COUNTDOWNS_KEY);
  const moneyRead = safeReadJson(V2_MONEY_KEY);

  const lists: Record<ListKey, ListEntry[]> = { ...defaults.lists };
  for (const key of ALL_LIST_KEYS) {
    const r = safeReadJson(v2ListKey(key));
    if (r.ok) lists[key] = sanitizeListEntries(r.value);
  }

  const stickers: Record<PageId, PlacedSticker[]> = { ...defaults.stickers };
  for (const pid of ALL_PAGE_IDS) {
    const r = safeReadJson(v2StickerKey(pid));
    if (r.ok) stickers[pid] = sanitizeStickerList(r.value);
  }

  const dayKeys = discoverStoredDayKeys();
  const days: Record<string, DayData> = {};
  const loadedDaySet = new Set<string>();
  for (const dk of dayKeys) {
    const r = safeReadJson(v2DayKey(dk));
    if (r.ok) {
      try {
        days[dk] = sanitizeDayData(r.value);
        loadedDaySet.add(dk);
      } catch {
        // Skip corrupted day without affecting other entries
      }
    }
  }

  knownStoredDayKeys = loadedDaySet;

  return {
    theme: meta.theme,
    startDate: meta.startDate,
    currency: meta.currency,
    userName: meta.userName,
    themeFor2027: meta.themeFor2027,
    days,
    goals: goalsRead.ok ? sanitizeGoals(goalsRead.value, defaults.goals) : defaults.goals,
    habits: habitsRead.ok ? sanitizeHabits(habitsRead.value, defaults.habits) : defaults.habits,
    lists,
    drawer: drawerRead.ok ? sanitizeDrawer(drawerRead.value, defaults.drawer) : defaults.drawer,
    countdowns: countdownsRead.ok
      ? sanitizeCountdowns(countdownsRead.value, defaults.countdowns)
      : defaults.countdowns,
    money: moneyRead.ok
      ? sanitizeMoneyEntries(moneyRead.value, defaults.money)
      : defaults.money,
    stickers,
  };
}

export function loadPlannerState(): PlannerState {
  const defaults = createDefaultState();
  try {
    if (typeof window === "undefined" || !window.localStorage) return defaults;

    const v2 = loadV2State();
    if (v2) {
      lastPersistedState = v2;
      return v2;
    }

    // Migrate legacy single-key planner state into sliced v2 storage
    const legacyRead = safeReadJson(LEGACY_STORAGE_KEY);
    if (legacyRead.ok) {
      const sanitized = sanitizePlannerState(legacyRead.value);
      const { allOk } = writeStateDiff(sanitized, true);
      if (allOk) {
        safeRemoveItem(LEGACY_STORAGE_KEY);
      }
      return sanitized;
    }

    lastPersistedState = null;
    knownStoredDayKeys = new Set();
    return defaults;
  } catch {
    return defaults;
  }
}

function writeStateDiff(
  state: PlannerState,
  forceAll = false
): { writes: number; allOk: boolean } {
  const hasMeta = safeGetItem(V2_META_KEY) !== null;
  const prev = forceAll || !hasMeta ? null : lastPersistedState;

  if (prev === state) {
    return { writes: 0, allOk: true };
  }

  let writes = 0;
  let allOk = true;

  const metaChanged =
    !prev ||
    prev.theme !== state.theme ||
    prev.startDate !== state.startDate ||
    prev.currency !== state.currency ||
    prev.userName !== state.userName ||
    prev.themeFor2027 !== state.themeFor2027;

  if (metaChanged) {
    writes += 1;
    const ok = safeWriteJson(V2_META_KEY, {
      version: 2,
      theme: state.theme,
      startDate: state.startDate,
      currency: state.currency,
      userName: state.userName,
      themeFor2027: state.themeFor2027,
    });
    if (!ok) allOk = false;
  }

  if (!prev || prev.goals !== state.goals) {
    writes += 1;
    if (!safeWriteJson(V2_GOALS_KEY, state.goals)) allOk = false;
  }

  if (!prev || prev.habits !== state.habits) {
    writes += 1;
    if (!safeWriteJson(V2_HABITS_KEY, state.habits)) allOk = false;
  }

  if (!prev || prev.drawer !== state.drawer) {
    writes += 1;
    if (!safeWriteJson(V2_DRAWER_KEY, state.drawer)) allOk = false;
  }

  if (!prev || prev.countdowns !== state.countdowns) {
    writes += 1;
    if (!safeWriteJson(V2_COUNTDOWNS_KEY, state.countdowns)) allOk = false;
  }

  if (!prev || prev.money !== state.money) {
    writes += 1;
    if (!safeWriteJson(V2_MONEY_KEY, state.money)) allOk = false;
  }

  if (!prev || prev.lists !== state.lists) {
    for (const key of ALL_LIST_KEYS) {
      if (!prev || prev.lists[key] !== state.lists[key]) {
        writes += 1;
        if (!safeWriteJson(v2ListKey(key), state.lists[key])) allOk = false;
      }
    }
  }

  if (!prev || prev.stickers !== state.stickers) {
    for (const pid of ALL_PAGE_IDS) {
      if (!prev || prev.stickers[pid] !== state.stickers[pid]) {
        writes += 1;
        if (!safeWriteJson(v2StickerKey(pid), state.stickers[pid])) allOk = false;
      }
    }
  }

  if (!prev || prev.days !== state.days) {
    const nextDayKeys = Object.keys(state.days);
    const nextDaySet = new Set(nextDayKeys);
    let indexChanged = !prev;

    for (const dk of nextDayKeys) {
      if (!prev || prev.days[dk] !== state.days[dk]) {
        writes += 1;
        if (safeWriteJson(v2DayKey(dk), state.days[dk])) {
          if (!knownStoredDayKeys.has(dk)) {
            knownStoredDayKeys.add(dk);
            indexChanged = true;
          }
        } else {
          allOk = false;
        }
      }
    }

    const keysToCheckForRemoval = forceAll
      ? new Set([...knownStoredDayKeys, ...discoverStoredDayKeys()])
      : knownStoredDayKeys;

    for (const oldDk of Array.from(keysToCheckForRemoval)) {
      if (!nextDaySet.has(oldDk)) {
        safeRemoveItem(v2DayKey(oldDk));
        knownStoredDayKeys.delete(oldDk);
        indexChanged = true;
      }
    }

    if (indexChanged) {
      writes += 1;
      if (!safeWriteJson(V2_DAYS_INDEX_KEY, Array.from(knownStoredDayKeys))) {
        allOk = false;
      }
    }
  }

  if (allOk) {
    lastPersistedState = state;
  }

  return { writes, allOk };
}

/**
 * Persist only the slices of PlannerState that changed since the last save.
 * Returns the saved timestamp when at least one write succeeded, or null if
 * nothing changed or storage was unavailable.
 */
export function savePlannerState(
  state: PlannerState,
  forceAll = false
): number | null {
  try {
    if (typeof window === "undefined" || !window.localStorage) return null;
    const { writes, allOk } = writeStateDiff(state, forceAll);
    if (writes === 0) return null;
    const now = Date.now();
    if (allOk) {
      safeSetItem(LAST_SAVED_KEY, String(now));
    }
    return now;
  } catch {
    return null;
  }
}

export function loadLastSavedAt(): number | null {
  try {
    const raw = safeGetItem(LAST_SAVED_KEY);
    if (!raw) return null;
    const num = Number(raw);
    return Number.isFinite(num) && num > 0 ? num : null;
  } catch {
    return null;
  }
}

export async function requestPersistentStorage(): Promise<boolean | null> {
  try {
    if (typeof navigator !== "undefined" && navigator.storage?.persist) {
      return await navigator.storage.persist();
    }
  } catch {
    // Ignore storage persistence errors
  }
  return null;
}

export function buildBackupPayload(state: PlannerState, startDate: string) {
  return {
    app: "Plan It Hella",
    version: 1,
    exportedAt: new Date().toISOString(),
    startDate,
    data: { ...state, startDate },
  };
}

export interface BackupSummary {
  startDate?: string;
  daysCount: number;
  goalsCount: number;
  habitsCount: number;
  drawerCount: number;
  countdownsCount: number;
  moneyCount: number;
}

export function parseBackupJson(
  rawText: string
):
  | { ok: true; state: PlannerState; summary: BackupSummary }
  | { ok: false; error: string } {
  try {
    const parsed = JSON.parse(rawText) as unknown;
    if (!isPlainObject(parsed)) {
      return { ok: false, error: "Backup file is not a valid JSON object." };
    }
    const candidate = isPlainObject(parsed.data) ? parsed.data : parsed;
    const hasPlannerShape =
      isPlainObject(candidate.days) ||
      Array.isArray(candidate.goals) ||
      Array.isArray(candidate.habits) ||
      isPlainObject(candidate.lists) ||
      Array.isArray(candidate.drawer) ||
      Array.isArray(candidate.money);

    if (!hasPlannerShape) {
      return {
        ok: false,
        error: "This JSON file does not look like a Plan It Hella backup.",
      };
    }

    const mergedCandidate =
      !candidate.startDate && isValidDateKey(parsed.startDate)
        ? { ...candidate, startDate: parsed.startDate }
        : candidate;

    const sanitized = sanitizePlannerState(mergedCandidate);
    return {
      ok: true,
      state: sanitized,
      summary: {
        startDate: sanitized.startDate,
        daysCount: Object.keys(sanitized.days).length,
        goalsCount: sanitized.goals.length,
        habitsCount: sanitized.habits.length,
        drawerCount: sanitized.drawer.length,
        countdownsCount: sanitized.countdowns.length,
        moneyCount: sanitized.money.length,
      },
    };
  } catch {
    return {
      ok: false,
      error: "Could not read that file. Make sure it is valid JSON.",
    };
  }
}

export function loadRecentEmojis(): string[] {
  const r = safeReadJson(RECENT_EMOJIS_KEY);
  if (!r.ok || !Array.isArray(r.value)) return [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of r.value) {
    if (typeof item === "string") {
      const trimmed = item.trim();
      if (trimmed && !seen.has(trimmed)) {
        seen.add(trimmed);
        result.push(trimmed);
        if (result.length >= MAX_RECENT_EMOJIS) break;
      }
    }
  }
  return result;
}

export function saveRecentEmojis(emojis: string[]): void {
  safeWriteJson(RECENT_EMOJIS_KEY, emojis.slice(0, MAX_RECENT_EMOJIS));
}

export function addRecentEmoji(current: string[], emoji: string): string[] {
  const cleaned = emoji.trim();
  if (!cleaned) return current;
  const next = [cleaned, ...current.filter((e) => e !== cleaned)].slice(
    0,
    MAX_RECENT_EMOJIS
  );
  saveRecentEmojis(next);
  return next;
}

export function makeId(prefix = "id"): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}
