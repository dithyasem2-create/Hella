import React, {
  Suspense,
  lazy,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Palette, Settings, Sticker, X } from "lucide-react";
import {
  CountdownItem,
  CurrencyCode,
  DayData,
  DrawerItem,
  Habit,
  ListEntry,
  ListKey,
  MoneyEntry,
  PageId,
  PlacedSticker,
  PlannerState,
  ThemeName,
  YearGoal,
} from "./types";
import { DEFAULT_CURRENCY } from "./utils/money";
import {
  formatYearLabel,
  getDefaultDateForWindow,
  getMonthKey,
  getTodayDateKey,
  getWindowEndDate,
  getWindowMonths,
  isValidDateKey,
} from "./utils/dates";
import {
  addRecentEmoji,
  createEmptyDay,
  getSystemDefaultTheme,
  loadLastSavedAt,
  loadPlannerState,
  loadRecentEmojis,
  makeId,
  requestPersistentStorage,
  savePlannerState,
} from "./utils/storage";
import { BinderNav } from "./components/BinderNav";
import {
  DEFAULT_STICKER_SIZE,
  StickerCanvasLayer,
} from "./components/StickerOverlay";
import { BottomDock } from "./components/BottomDock";
import { StartDateModal } from "./components/StartDateModal";
import { TodayPage } from "./pages/TodayPage";

const MonthPage = lazy(() =>
  import("./pages/MonthPage").then((m) => ({ default: m.MonthPage }))
);
const YearPage = lazy(() =>
  import("./pages/YearPage").then((m) => ({ default: m.YearPage }))
);
const TrackPage = lazy(() =>
  import("./pages/TrackPage").then((m) => ({ default: m.TrackPage }))
);
const ListsPage = lazy(() =>
  import("./pages/ListsPage").then((m) => ({ default: m.ListsPage }))
);
const HellaPage = lazy(() =>
  import("./pages/HellaPage").then((m) => ({ default: m.HellaPage }))
);
const MoneyPage = lazy(() =>
  import("./pages/MoneyPage").then((m) => ({ default: m.MoneyPage }))
);
const DrawerPage = lazy(() =>
  import("./pages/DrawerPage").then((m) => ({ default: m.DrawerPage }))
);
const WrappedPage = lazy(() =>
  import("./pages/WrappedPage").then((m) => ({ default: m.WrappedPage }))
);
const CountdownsPage = lazy(() =>
  import("./pages/CountdownsPage").then((m) => ({ default: m.CountdownsPage }))
);
const EmojiPickerSheet = lazy(() =>
  import("./components/EmojiPickerSheet").then((m) => ({
    default: m.EmojiPickerSheet,
  }))
);
const SettingsModal = lazy(() =>
  import("./components/SettingsModal").then((m) => ({
    default: m.SettingsModal,
  }))
);

const THEME_ORDER: ThemeName[] = ["midnight", "lilac", "bubblegum"];

const THEME_LABELS: Record<ThemeName, string> = {
  midnight: "Midnight",
  lilac: "Lilac",
  bubblegum: "Bubblegum",
};

const SAVE_DEBOUNCE_MS = 300;
const EMPTY_DAY: DayData = createEmptyDay();
const EMPTY_STICKERS: PlacedSticker[] = [];

export default function App() {
  const [initialState] = useState<PlannerState>(() => loadPlannerState());
  const [state, setState] = useState<PlannerState>(initialState);
  const [systemTheme] = useState<ThemeName>(() => getSystemDefaultTheme());
  const initialLastSaved = useMemo(() => loadLastSavedAt(), []);
  const lastSavedAtRef = useRef<number | null>(initialLastSaved);
  const [lastSavedAt, setLastSavedAt] = useState<number | null>(initialLastSaved);
  const storagePersistedRef = useRef<boolean | null>(null);
  const [storagePersisted, setStoragePersisted] = useState<boolean | null>(null);
  const [recentEmojis, setRecentEmojis] = useState<string[]>(() =>
    loadRecentEmojis()
  );

  const [fallbackStartDate] = useState<string>(() => getTodayDateKey());
  const startDate = state.startDate ?? fallbackStartDate;
  const needsStartDatePrompt = !state.startDate;
  const windowMonths = useMemo(() => getWindowMonths(startDate), [startDate]);
  const yearLabel = useMemo(() => formatYearLabel(startDate), [startDate]);

  const [activePage, setActivePage] = useState<PageId>("today");
  const [selectedDate, setSelectedDate] = useState<string>(() =>
    getDefaultDateForWindow(initialState.startDate ?? fallbackStartDate)
  );
  const [monthViewKey, setMonthViewKey] = useState<string>(() =>
    getMonthKey(
      getDefaultDateForWindow(initialState.startDate ?? fallbackStartDate)
    )
  );

  const [stickerTrayOpen, setStickerTrayOpen] = useState(false);
  const [pickerMounted, setPickerMounted] = useState(false);
  const [selectedStickerId, setSelectedStickerId] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsMounted, setSettingsMounted] = useState(false);

  const [rescueBanner, setRescueBanner] = useState<{
    message: string;
    todoText?: string;
    dateKey?: string;
    todoId?: string;
  } | null>(null);
  const [highlightedTodoId, setHighlightedTodoId] = useState<string | null>(null);

  const pageCanvasRef = useRef<HTMLDivElement | null>(null);
  const pickerSheetRef = useRef<HTMLDivElement | null>(null);
  const stateRef = useRef(state);
  stateRef.current = state;
  const settingsOpenRef = useRef(settingsOpen);
  settingsOpenRef.current = settingsOpen;
  const saveTimerRef = useRef<number | null>(null);
  const isFirstRenderRef = useRef(true);
  const dirtyRef = useRef(false);
  const skipNextSaveEffectRef = useRef(false);

  const activeTheme: ThemeName = state.theme ?? systemTheme;
  const activeCurrency: CurrencyCode = state.currency ?? DEFAULT_CURRENCY;

  const recordSavedAt = useCallback((ts: number | null) => {
    if (ts === null) return;
    lastSavedAtRef.current = ts;
    if (settingsOpenRef.current) {
      setLastSavedAt(ts);
    }
  }, []);

  const flushSaveNow = useCallback(() => {
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    if (!dirtyRef.current) return;
    dirtyRef.current = false;
    const ts = savePlannerState(stateRef.current);
    recordSavedAt(ts);
  }, [recordSavedAt]);

  // Request persistent storage after initial idle without triggering a boot re-render
  useEffect(() => {
    const id = window.setTimeout(() => {
      void requestPersistentStorage().then((granted) => {
        if (granted !== null) {
          storagePersistedRef.current = granted;
          if (settingsOpenRef.current) {
            setStoragePersisted(granted);
          }
        }
      });
    }, 3000);
    return () => window.clearTimeout(id);
  }, []);

  // Debounced 300ms save on state changes (writes only changed slices)
  useEffect(() => {
    if (isFirstRenderRef.current) {
      isFirstRenderRef.current = false;
      return;
    }
    if (skipNextSaveEffectRef.current) {
      skipNextSaveEffectRef.current = false;
      return;
    }
    dirtyRef.current = true;
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
    }
    saveTimerRef.current = window.setTimeout(() => {
      saveTimerRef.current = null;
      dirtyRef.current = false;
      const ts = savePlannerState(stateRef.current);
      recordSavedAt(ts);
    }, SAVE_DEBOUNCE_MS);
  }, [state, recordSavedAt]);

  // Flush unsaved data immediately when page is hidden or closed
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        flushSaveNow();
      }
    };
    const handlePageHide = () => {
      flushSaveNow();
    };
    const handleBeforeUnload = () => {
      flushSaveNow();
    };

    document.addEventListener("visibilitychange", handleVisibilityChange, {
      passive: true,
    });
    window.addEventListener("pagehide", handlePageHide, { passive: true });
    window.addEventListener("beforeunload", handleBeforeUnload);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("pagehide", handlePageHide);
      window.removeEventListener("beforeunload", handleBeforeUnload);
      flushSaveNow();
    };
  }, [flushSaveNow]);

  // Keep theme attribute and dynamic document title synced
  useEffect(() => {
    if (document.documentElement.getAttribute("data-theme") !== activeTheme) {
      document.documentElement.setAttribute("data-theme", activeTheme);
    }
    document.documentElement.style.backgroundColor = "";
  }, [activeTheme]);

  useEffect(() => {
    document.title = `Plan It Hella — ${yearLabel} Planner & Junk Journal`;
  }, [yearLabel]);

  // Keep focused input visible above virtual phone keyboard
  useEffect(() => {
    const scrollFocusedIntoView = () => {
      const active = document.activeElement as HTMLElement | null;
      if (
        active &&
        (active.tagName === "INPUT" ||
          active.tagName === "TEXTAREA" ||
          active.tagName === "SELECT")
      ) {
        window.setTimeout(() => {
          active.scrollIntoView({ block: "nearest", behavior: "smooth" });
        }, 120);
      }
    };

    const handleFocusIn = (e: FocusEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT")
      ) {
        window.setTimeout(() => {
          target.scrollIntoView({ block: "nearest", behavior: "smooth" });
        }, 150);
      }
    };

    document.addEventListener("focusin", handleFocusIn, { passive: true });
    const vv = window.visualViewport;
    vv?.addEventListener("resize", scrollFocusedIntoView, { passive: true });

    return () => {
      document.removeEventListener("focusin", handleFocusIn);
      vv?.removeEventListener("resize", scrollFocusedIntoView);
    };
  }, []);

  const cycleTheme = useCallback(() => {
    setState((prev) => {
      const current = prev.theme ?? systemTheme;
      const idx = THEME_ORDER.indexOf(current);
      const next = THEME_ORDER[(idx + 1) % THEME_ORDER.length];
      return { ...prev, theme: next };
    });
  }, [systemTheme]);

  const currentDay: DayData = state.days[selectedDate] ?? EMPTY_DAY;

  const updateDay = useCallback(
    (dateKey: string, updater: (prev: DayData) => DayData) => {
      setState((prev) => {
        const existing = prev.days[dateKey] ?? createEmptyDay();
        const updated = updater(existing);
        if (updated === existing && prev.days[dateKey]) return prev;
        return {
          ...prev,
          days: {
            ...prev.days,
            [dateKey]: updated,
          },
        };
      });
    },
    []
  );

  const handleDiaryChange = useCallback(
    (dateKey: string, diary: string) => {
      updateDay(dateKey, (prev) =>
        prev.diary === diary ? prev : { ...prev, diary }
      );
    },
    [updateDay]
  );

  const handleChangeUserName = useCallback((userName: string) => {
    setState((prev) => (prev.userName === userName ? prev : { ...prev, userName }));
  }, []);

  const handleChangeGoals = useCallback((goals: YearGoal[]) => {
    setState((prev) => ({ ...prev, goals }));
  }, []);

  const handleChangeHabits = useCallback((habits: Habit[]) => {
    setState((prev) => ({ ...prev, habits }));
  }, []);

  const handleChangeDrawer = useCallback((drawer: DrawerItem[]) => {
    setState((prev) => ({ ...prev, drawer }));
  }, []);

  const handleChangeYearTheme = useCallback((themeFor2027: string) => {
    setState((prev) =>
      prev.themeFor2027 === themeFor2027 ? prev : { ...prev, themeFor2027 }
    );
  }, []);

  const handleChangeCountdowns = useCallback((countdowns: CountdownItem[]) => {
    setState((prev) => ({ ...prev, countdowns }));
  }, []);

  const handleChangeMoney = useCallback((money: MoneyEntry[]) => {
    setState((prev) => ({ ...prev, money }));
  }, []);

  const handleChangeCurrency = useCallback((currency: CurrencyCode) => {
    setState((prev) =>
      prev.currency === currency ? prev : { ...prev, currency }
    );
  }, []);

  const handleSelectPage = useCallback((page: PageId) => {
    setActivePage(page);
    setSelectedStickerId(null);
  }, []);

  const handleOpenDayInToday = useCallback((dateKey: string) => {
    setSelectedDate(dateKey);
    setMonthViewKey(getMonthKey(dateKey));
    setActivePage("today");
    setSelectedStickerId(null);
  }, []);

  const handleChangeSelectedDate = useCallback((dateKey: string) => {
    setSelectedDate(dateKey);
    setMonthViewKey(getMonthKey(dateKey));
  }, []);

  const handleChangeStartDate = useCallback(
    (newStartDate: string) => {
      if (!isValidDateKey(newStartDate)) return;
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
      const nextState: PlannerState = {
        ...stateRef.current,
        startDate: newStartDate,
      };
      stateRef.current = nextState;
      dirtyRef.current = false;
      skipNextSaveEffectRef.current = true;
      setState(nextState);
      const ts = savePlannerState(nextState);
      recordSavedAt(ts);

      const nextSelected = getDefaultDateForWindow(newStartDate);
      setSelectedDate(nextSelected);
      setMonthViewKey(getMonthKey(nextSelected));
      setRescueBanner(null);
      setHighlightedTodoId(null);
    },
    [recordSavedAt]
  );

  const currentStickers = state.stickers[activePage] ?? EMPTY_STICKERS;

  const updatePageStickers = useCallback(
    (nextStickers: PlacedSticker[]) => {
      setState((prev) => ({
        ...prev,
        stickers: {
          ...prev.stickers,
          [activePage]: nextStickers,
        },
      }));
    },
    [activePage]
  );

  const handleDropSticker = useCallback(
    (emoji: string) => {
      const cleaned = emoji.trim();
      if (!cleaned) return;

      const size = DEFAULT_STICKER_SIZE;
      const containerEl = pageCanvasRef.current;
      const sheetEl = pickerSheetRef.current;

      let x = 44;
      let y = 120;

      if (containerEl) {
        const containerRect = containerEl.getBoundingClientRect();
        const containerWidth = Math.max(containerRect.width, 200);
        const viewportH = window.visualViewport?.height ?? window.innerHeight;
        const viewportW = window.visualViewport?.width ?? window.innerWidth;

        const sheetRect = sheetEl?.getBoundingClientRect();
        const visibleBottom =
          sheetRect && sheetRect.height > 0
            ? Math.max(120, sheetRect.top)
            : viewportH;

        const visibleTop = Math.max(
          0,
          Math.min(containerRect.top, visibleBottom - size)
        );

        const centerClientY = visibleTop + (visibleBottom - visibleTop) * 0.5;
        let rawY = centerClientY - containerRect.top - size / 2;

        // Keep sticker + resize handle clearly above the bottom sheet
        const maxYAboveSheet = visibleBottom - containerRect.top - size - 24;
        if (rawY > maxYAboveSheet) {
          rawY = maxYAboveSheet;
        }

        // Keep sticker inside visible canvas area (leave room for top toolbar if possible)
        const minY = Math.max(4, visibleTop - containerRect.top + 8);
        if (rawY < minY) {
          rawY = minY;
        }

        y = Math.max(4, Math.round(rawY));

        const visibleLeft = Math.max(0, containerRect.left);
        const visibleRight = Math.min(viewportW, containerRect.right);
        const centerClientX = (visibleLeft + visibleRight) / 2;
        const leftPx = centerClientX - containerRect.left - size / 2;
        x = Math.max(0, Math.min(92, (leftPx / containerWidth) * 100));

        // Gently offset if another sticker already sits on the exact same center
        const existing = stateRef.current.stickers[activePage] ?? [];
        let attempts = 0;
        while (attempts < 10) {
          const curCenterX = (x / 100) * containerWidth + size / 2;
          const curCenterY = y + size / 2;
          const overlaps = existing.some((s) => {
            const sSize = s.size ?? DEFAULT_STICKER_SIZE;
            const sx = (s.x / 100) * containerWidth + sSize / 2;
            const sy = s.y + sSize / 2;
            return Math.hypot(sx - curCenterX, sy - curCenterY) < 12;
          });
          if (!overlaps) break;
          attempts += 1;
          const angle = attempts * 1.25;
          const radius = 14 + attempts * 3;
          const nextLeft = leftPx + Math.cos(angle) * radius;
          const nextY = rawY + Math.sin(angle) * radius;
          x = Math.max(2, Math.min(90, (nextLeft / containerWidth) * 100));
          y = Math.max(
            minY,
            Math.min(Math.max(minY, maxYAboveSheet), Math.round(nextY))
          );
        }
      }

      const newSticker: PlacedSticker = {
        id: makeId("stk"),
        emoji: cleaned,
        x: Math.round(x * 100) / 100,
        y,
        size,
        rotation: 0,
      };

      setState((prev) => ({
        ...prev,
        stickers: {
          ...prev.stickers,
          [activePage]: [...(prev.stickers[activePage] ?? []), newSticker],
        },
      }));
      setSelectedStickerId(newSticker.id);
      setRecentEmojis((prev) => addRecentEmoji(prev, cleaned));
    },
    [activePage]
  );

  const handleRemoveSticker = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        stickers: {
          ...prev.stickers,
          [activePage]: (prev.stickers[activePage] ?? []).filter(
            (s) => s.id !== id
          ),
        },
      }));
      setSelectedStickerId((prev) => (prev === id ? null : prev));
    },
    [activePage]
  );

  const handleQuickAddTodo = useCallback(
    (text: string) => {
      updateDay(selectedDate, (prev) => ({
        ...prev,
        todos: [...prev.todos, { id: makeId("todo"), text, done: false }],
      }));
    },
    [selectedDate, updateDay]
  );

  const handleRescueToday = useCallback(() => {
    const latestState = stateRef.current;
    const todayData = latestState.days[selectedDate] ?? EMPTY_DAY;
    const todayUnchecked = todayData.todos.find((t) => !t.done);
    if (todayUnchecked) {
      setActivePage("today");
      setHighlightedTodoId(todayUnchecked.id);
      setRescueBanner({
        message: `first unchecked to-do for ${selectedDate}:`,
        todoText: todayUnchecked.text,
        dateKey: selectedDate,
        todoId: todayUnchecked.id,
      });
      return;
    }

    const endDate = getWindowEndDate(startDate);
    const sortedDayKeys = Object.keys(latestState.days)
      .filter((dk) => dk >= startDate && dk <= endDate)
      .sort();
    for (const dk of sortedDayKeys) {
      const found = latestState.days[dk]?.todos?.find((t) => !t.done);
      if (found) {
        setSelectedDate(dk);
        setMonthViewKey(getMonthKey(dk));
        setActivePage("today");
        setHighlightedTodoId(found.id);
        setRescueBanner({
          message: `first unchecked to-do (${dk}):`,
          todoText: found.text,
          dateKey: dk,
          todoId: found.id,
        });
        return;
      }
    }

    setHighlightedTodoId(null);
    setRescueBanner({
      message: "all clear — you have zero unchecked to-dos right now!",
    });
  }, [selectedDate, startDate]);

  const handlePlanMyWeek = useCallback(() => {
    setMonthViewKey(getMonthKey(selectedDate));
    setActivePage("month");
  }, [selectedDate]);

  const handleToggleStickerTray = useCallback(() => {
    setPickerMounted(true);
    setStickerTrayOpen((v) => !v);
  }, []);

  const handleCloseStickerTray = useCallback(() => {
    setStickerTrayOpen(false);
  }, []);

  const handleOpenSettings = useCallback(() => {
    setSettingsMounted(true);
    setLastSavedAt(lastSavedAtRef.current);
    setStoragePersisted(storagePersistedRef.current);
    setSettingsOpen(true);
  }, []);

  const handleCloseSettings = useCallback(() => {
    setSettingsOpen(false);
  }, []);

  const handleDismissRescue = useCallback(() => {
    setRescueBanner(null);
    setHighlightedTodoId(null);
  }, []);

  const handleRestoreBackup = useCallback(
    (restored: PlannerState) => {
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
      const effectiveRestoredStart = restored.startDate ?? stateRef.current.startDate;
      const merged: PlannerState = effectiveRestoredStart
        ? { ...restored, startDate: effectiveRestoredStart }
        : restored;
      stateRef.current = merged;
      dirtyRef.current = false;
      skipNextSaveEffectRef.current = true;
      setState(merged);
      const ts = savePlannerState(merged, true);
      recordSavedAt(ts);
      if (effectiveRestoredStart) {
        const nextSelected = getDefaultDateForWindow(effectiveRestoredStart);
        setSelectedDate(nextSelected);
        setMonthViewKey(getMonthKey(nextSelected));
      }
    },
    [recordSavedAt]
  );

  const handleUpdateList = useCallback((key: ListKey, items: ListEntry[]) => {
    setState((prev) => ({
      ...prev,
      lists: { ...prev.lists, [key]: items },
    }));
  }, []);

  return (
    <div
      data-theme={activeTheme}
      className="grid-paper min-h-dvh overflow-x-clip flex flex-col md:flex-row text-[var(--text-primary)]"
    >
      {/* Mobile top utility bar with safe-area padding */}
      <header
        style={{
          paddingTop: "max(0.375rem, env(safe-area-inset-top))",
          paddingLeft: "max(0.625rem, env(safe-area-inset-left))",
          paddingRight: "max(0.625rem, env(safe-area-inset-right))",
        }}
        className="md:hidden bg-[var(--bg-binder)] border-b border-[var(--border-paper)] pb-1.5 flex items-center justify-between gap-1.5"
      >
        <span className="font-hand text-xl sm:text-2xl font-bold leading-none whitespace-nowrap shrink-0">
          Plan It Hella
        </span>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={cycleTheme}
            aria-label={`Colors — switch theme (current: ${THEME_LABELS[activeTheme]})`}
            className="min-h-[44px] min-w-[44px] px-2 sm:px-2.5 py-1 rounded-md border border-[var(--border-paper)] bg-[var(--bg-paper)] text-[11px] sm:text-xs font-bold flex items-center justify-center gap-1 sm:gap-1.5 whitespace-nowrap"
          >
            <Palette className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0" />
            <span>colors</span>
          </button>
          <button
            type="button"
            onClick={handleToggleStickerTray}
            aria-expanded={stickerTrayOpen}
            aria-label="Stickers — open sticker stash"
            className="min-h-[44px] min-w-[44px] px-2 sm:px-2.5 py-1 rounded-md border border-[var(--border-paper)] bg-[var(--bg-paper)] text-[11px] sm:text-xs font-bold flex items-center justify-center gap-1 sm:gap-1.5 whitespace-nowrap"
          >
            <Sticker className="w-3.5 h-3.5 text-[var(--accent-secondary)] shrink-0" />
            <span>stickers</span>
          </button>
          <button
            type="button"
            onClick={handleOpenSettings}
            aria-label="Open settings and backup"
            className="min-h-[44px] min-w-[44px] px-2 py-1 rounded-md border border-[var(--border-paper)] bg-[var(--bg-paper)] text-xs font-bold flex items-center justify-center"
          >
            <Settings className="w-4 h-4 text-[var(--text-muted)]" />
          </button>
        </div>
      </header>

      <BinderNav
        activePage={activePage}
        onSelectPage={handleSelectPage}
        yearLabel={yearLabel}
      />

      {/* Main workspace column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Desktop top utility bar */}
        <div className="hidden md:flex items-center justify-end gap-2 px-6 pt-4">
          <button
            type="button"
            onClick={cycleTheme}
            aria-label={`Colors: ${THEME_LABELS[activeTheme]} — cycle color theme`}
            className="min-h-[44px] px-3.5 py-1.5 rounded-md border border-[var(--border-paper)] bg-[var(--bg-paper)] text-xs font-bold flex items-center gap-2 hover:bg-[var(--bg-paper-alt)]"
          >
            <Palette className="w-4 h-4 text-[var(--accent-primary)]" />
            <span>colors: {THEME_LABELS[activeTheme]}</span>
          </button>
          <button
            type="button"
            onClick={handleToggleStickerTray}
            aria-expanded={stickerTrayOpen}
            aria-label="Stickers — toggle sticker stash"
            className="min-h-[44px] px-3.5 py-1.5 rounded-md border border-[var(--border-paper)] bg-[var(--bg-paper)] text-xs font-bold flex items-center gap-2 hover:bg-[var(--bg-paper-alt)]"
          >
            <Sticker className="w-4 h-4 text-[var(--accent-secondary)]" />
            <span>stickers</span>
          </button>
          <button
            type="button"
            onClick={handleOpenSettings}
            aria-label="Open settings and backup"
            className="min-h-[44px] px-3.5 py-1.5 rounded-md border border-[var(--border-paper)] bg-[var(--bg-paper)] text-xs font-bold flex items-center gap-2 hover:bg-[var(--bg-paper-alt)]"
          >
            <Settings className="w-4 h-4 text-[var(--text-muted)]" />
            <span>settings</span>
          </button>
        </div>

        {/* Page canvas with sticker overlay */}
        <main
          ref={pageCanvasRef}
          className={`relative flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-4 ${
            stickerTrayOpen ? "pb-[52dvh]" : "pb-32 sm:pb-20"
          }`}
        >
          <StickerCanvasLayer
            stickers={currentStickers}
            containerRef={pageCanvasRef}
            onCommitStickers={updatePageStickers}
            onRemoveSticker={handleRemoveSticker}
            selectedId={selectedStickerId}
            onSelectId={setSelectedStickerId}
          />

          {rescueBanner && (
            <div
              role="status"
              className="paper-card rounded-xl p-3.5 mb-5 flex flex-wrap items-center justify-between gap-3 border-[var(--accent-primary)]"
            >
              <div className="min-w-0 flex-1">
                <p className="text-xs text-[var(--text-muted)]">
                  {rescueBanner.message}
                </p>
                {rescueBanner.todoText && (
                  <p className="font-hand text-2xl font-bold text-[var(--accent-primary)] break-words">
                    {rescueBanner.todoText}
                  </p>
                )}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleDismissRescue}
                  aria-label="Dismiss rescue suggestion"
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-md border border-[var(--border-paper)]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {activePage === "today" && (
            <TodayPage
              startDate={startDate}
              selectedDate={selectedDate}
              onChangeDate={handleChangeSelectedDate}
              userName={state.userName}
              onChangeUserName={handleChangeUserName}
              dayData={currentDay}
              onUpdateDay={updateDay}
              highlightedTodoId={highlightedTodoId}
            />
          )}

          {activePage !== "today" && (
            <Suspense fallback={<div className="min-h-[240px]" aria-hidden="true" />}>
              {activePage === "month" && (
                <MonthPage
                  startDate={startDate}
                  windowMonths={windowMonths}
                  monthKey={monthViewKey}
                  onChangeMonthKey={setMonthViewKey}
                  selectedDate={selectedDate}
                  days={state.days}
                  money={state.money}
                  onOpenDay={handleOpenDayInToday}
                />
              )}

              {activePage === "year" && (
                <YearPage
                  startDate={startDate}
                  yearLabel={yearLabel}
                  goals={state.goals}
                  onChangeGoals={handleChangeGoals}
                />
              )}

              {activePage === "track" && (
                <TrackPage
                  yearLabel={yearLabel}
                  windowMonths={windowMonths}
                  habits={state.habits}
                  onChangeHabits={handleChangeHabits}
                  days={state.days}
                  monthKey={monthViewKey}
                  onChangeMonthKey={setMonthViewKey}
                  onOpenDay={handleOpenDayInToday}
                />
              )}

              {activePage === "lists" && (
                <ListsPage lists={state.lists} onUpdateList={handleUpdateList} />
              )}

              {activePage === "hella" && (
                <HellaPage
                  startDate={startDate}
                  selectedDate={selectedDate}
                  onChangeDate={handleChangeSelectedDate}
                  diaryText={currentDay.diary}
                  onChangeDiary={handleDiaryChange}
                />
              )}

              {activePage === "money" && (
                <MoneyPage
                  money={state.money}
                  currency={activeCurrency}
                  onChangeMoney={handleChangeMoney}
                />
              )}

              {activePage === "drawer" && (
                <DrawerPage
                  items={state.drawer}
                  onChangeItems={handleChangeDrawer}
                />
              )}

              {activePage === "wrapped" && (
                <WrappedPage
                  startDate={startDate}
                  yearLabel={yearLabel}
                  windowMonths={windowMonths}
                  days={state.days}
                  habits={state.habits}
                  goals={state.goals}
                  drawerCount={state.drawer.length}
                  money={state.money}
                  currency={activeCurrency}
                  yearTheme={state.themeFor2027}
                  onChangeYearTheme={handleChangeYearTheme}
                />
              )}

              {activePage === "countdowns" && (
                <CountdownsPage
                  startDate={startDate}
                  selectedDate={selectedDate}
                  yearLabel={yearLabel}
                  countdowns={state.countdowns}
                  onChangeCountdowns={handleChangeCountdowns}
                />
              )}
            </Suspense>
          )}
        </main>

        <BottomDock
          onQuickAddTodo={handleQuickAddTodo}
          onPlanMyWeek={handlePlanMyWeek}
          onRescueToday={handleRescueToday}
        />
      </div>

      {pickerMounted && (
        <Suspense fallback={null}>
          <EmojiPickerSheet
            open={stickerTrayOpen}
            onClose={handleCloseStickerTray}
            onDropSticker={handleDropSticker}
            recentEmojis={recentEmojis}
            sheetRef={pickerSheetRef}
          />
        </Suspense>
      )}

      {needsStartDatePrompt && (
        <StartDateModal
          open={needsStartDatePrompt}
          onConfirmStartDate={handleChangeStartDate}
        />
      )}

      {settingsMounted && (
        <Suspense fallback={null}>
          <SettingsModal
            open={settingsOpen}
            onClose={handleCloseSettings}
            state={state}
            startDate={startDate}
            onChangeStartDate={handleChangeStartDate}
            currency={activeCurrency}
            onChangeCurrency={handleChangeCurrency}
            lastSavedAt={lastSavedAt}
            storagePersisted={storagePersisted}
            onRestoreBackup={handleRestoreBackup}
          />
        </Suspense>
      )}
    </div>
  );
}
