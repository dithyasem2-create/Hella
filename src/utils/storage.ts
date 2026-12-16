import {
  CountdownItem,
  DayData,
  DrawerCategory,
  DrawerItem,
  Habit,
  ListEntry,
  ListKey,
  MoodValue,
  PageId,
  PlacedSticker,
  PlannerState,
  ThemeName,
  YearGoal,
} from "../types";

const STORAGE_KEY = "dear-me-2027-planner-v1";
const LAST_SAVED_KEY = "dear-me-2027-last-saved-v1";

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
    stickers: {
      today: [],
      month: [],
      year: [],
      track: [],
      lists: [],
      hella: [],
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

export function sanitizePlannerState(raw: unknown): PlannerState {
  const defaults = createDefaultState();
  if (!isPlainObject(raw)) return defaults;

  const theme =
    typeof raw.theme === "string" && VALID_THEMES.has(raw.theme as ThemeName)
      ? (raw.theme as ThemeName)
      : undefined;

  const days: Record<string, DayData> = {};
  if (isPlainObject(raw.days)) {
    for (const [k, v] of Object.entries(raw.days)) {
      if (typeof k === "string") {
        try {
          days[k] = sanitizeDayData(v);
        } catch {
          // Skip corrupted day record without crashing
        }
      }
    }
  }

  const goals: YearGoal[] = Array.isArray(raw.goals)
    ? raw.goals
        .filter((g): g is Record<string, unknown> => isPlainObject(g) && typeof g.text === "string")
        .map((g) => ({
          id: typeof g.id === "string" ? g.id : makeId("goal"),
          text: g.text as string,
          done: Boolean(g.done),
        }))
    : defaults.goals;

  const habits: Habit[] = Array.isArray(raw.habits)
    ? raw.habits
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
        })
    : defaults.habits;

  const lists: Record<ListKey, ListEntry[]> = { ...defaults.lists };
  if (isPlainObject(raw.lists)) {
    for (const key of ALL_LIST_KEYS) {
      const arr = raw.lists[key];
      if (Array.isArray(arr)) {
        lists[key] = arr
          .filter((item): item is Record<string, unknown> => isPlainObject(item) && typeof item.text === "string")
          .map((item) => ({
            id: typeof item.id === "string" ? item.id : makeId("list"),
            text: item.text as string,
            done: Boolean(item.done),
          }));
      }
    }
  }

  const drawer: DrawerItem[] = Array.isArray(raw.drawer)
    ? raw.drawer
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
        }))
    : defaults.drawer;

  const countdowns: CountdownItem[] = Array.isArray(raw.countdowns)
    ? raw.countdowns
        .filter(
          (c): c is Record<string, unknown> =>
            isPlainObject(c) && typeof c.name === "string" && typeof c.date === "string"
        )
        .map((c) => ({
          id: typeof c.id === "string" ? c.id : makeId("cd"),
          name: c.name as string,
          date: c.date as string,
        }))
    : defaults.countdowns;

  const stickers: Record<PageId, PlacedSticker[]> = { ...defaults.stickers };
  if (isPlainObject(raw.stickers)) {
    for (const pid of ALL_PAGE_IDS) {
      const arr = raw.stickers[pid];
      if (Array.isArray(arr)) {
        stickers[pid] = arr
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
    }
  }

  return {
    theme,
    userName:
      typeof raw.userName === "string" && raw.userName.trim()
        ? raw.userName
        : defaults.userName,
    themeFor2027: typeof raw.themeFor2027 === "string" ? raw.themeFor2027 : "",
    days,
    goals,
    habits,
    lists,
    drawer,
    countdowns,
    stickers,
  };
}

export function loadPlannerState(): PlannerState {
  const defaults = createDefaultState();
  try {
    if (typeof window === "undefined" || !window.localStorage) return defaults;
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as unknown;
    return sanitizePlannerState(parsed);
  } catch {
    return defaults;
  }
}

export function savePlannerState(state: PlannerState): number | null {
  try {
    if (typeof window === "undefined" || !window.localStorage) return null;
    const serialized = JSON.stringify(state);
    window.localStorage.setItem(STORAGE_KEY, serialized);
    const now = Date.now();
    try {
      window.localStorage.setItem(LAST_SAVED_KEY, String(now));
    } catch {
      // Ignore secondary timestamp write failure
    }
    return now;
  } catch {
    return null;
  }
}

export function loadLastSavedAt(): number | null {
  try {
    if (typeof window === "undefined" || !window.localStorage) return null;
    const raw = window.localStorage.getItem(LAST_SAVED_KEY);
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

export interface BackupSummary {
  daysCount: number;
  goalsCount: number;
  habitsCount: number;
  drawerCount: number;
  countdownsCount: number;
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
      Array.isArray(candidate.drawer);

    if (!hasPlannerShape) {
      return {
        ok: false,
        error: "This JSON file does not look like a Dear Me backup.",
      };
    }

    const sanitized = sanitizePlannerState(candidate);
    return {
      ok: true,
      state: sanitized,
      summary: {
        daysCount: Object.keys(sanitized.days).length,
        goalsCount: sanitized.goals.length,
        habitsCount: sanitized.habits.length,
        drawerCount: sanitized.drawer.length,
        countdownsCount: sanitized.countdowns.length,
      },
    };
  } catch {
    return {
      ok: false,
      error: "Could not read that file. Make sure it is valid JSON.",
    };
  }
}

export function makeId(prefix = "id"): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}
