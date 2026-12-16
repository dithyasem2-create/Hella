import React, { useCallback, useEffect, useRef, useState } from "react";
import { Palette, Settings, Sticker, X } from "lucide-react";
import { DayData, ListEntry, ListKey, PageId, PlacedSticker, PlannerState, ThemeName } from "./types";
import { getDefault2027Date, parseDateKey } from "./utils/dates";
import {
  createEmptyDay,
  getSystemDefaultTheme,
  loadLastSavedAt,
  loadPlannerState,
  makeId,
  requestPersistentStorage,
  savePlannerState,
} from "./utils/storage";
import { BinderNav } from "./components/BinderNav";
import {
  StickerCanvasLayer,
  StickerTray,
} from "./components/StickerOverlay";
import { BottomDock } from "./components/BottomDock";
import { AskPlannerModal } from "./components/AskPlannerModal";
import { SettingsModal } from "./components/SettingsModal";
import { TodayPage } from "./pages/TodayPage";
import { MonthPage } from "./pages/MonthPage";
import { YearPage } from "./pages/YearPage";
import { TrackPage } from "./pages/TrackPage";
import { ListsPage } from "./pages/ListsPage";
import { HellaPage } from "./pages/HellaPage";
import { DrawerPage } from "./pages/DrawerPage";
import { WrappedPage } from "./pages/WrappedPage";
import { CountdownsPage } from "./pages/CountdownsPage";

const THEME_ORDER: ThemeName[] = ["midnight", "lilac", "bubblegum"];

const THEME_LABELS: Record<ThemeName, string> = {
  midnight: "Midnight",
  lilac: "Lilac",
  bubblegum: "Bubblegum",
};

const SAVE_DEBOUNCE_MS = 300;

export default function App() {
  const [state, setState] = useState<PlannerState>(() => loadPlannerState());
  const [lastSavedAt, setLastSavedAt] = useState<number | null>(() =>
    loadLastSavedAt()
  );
  const [storagePersisted, setStoragePersisted] = useState<boolean | null>(null);

  const [activePage, setActivePage] = useState<PageId>("today");
  const [selectedDate, setSelectedDate] = useState<string>(() =>
    getDefault2027Date()
  );
  const [monthViewIndex, setMonthViewIndex] = useState<number>(() =>
    parseDateKey(getDefault2027Date()).getMonth()
  );

  const [stickerTrayOpen, setStickerTrayOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const [rescueBanner, setRescueBanner] = useState<{
    message: string;
    todoText?: string;
    dateKey?: string;
    todoId?: string;
  } | null>(null);
  const [highlightedTodoId, setHighlightedTodoId] = useState<string | null>(null);

  const [chatOpen, setChatOpen] = useState(false);
  const [chatInitialPrompt, setChatInitialPrompt] = useState<string | null>(null);

  const pageCanvasRef = useRef<HTMLDivElement | null>(null);
  const stateRef = useRef(state);
  stateRef.current = state;
  const saveTimerRef = useRef<number | null>(null);
  const isFirstRenderRef = useRef(true);

  const activeTheme: ThemeName = state.theme ?? getSystemDefaultTheme();

  const flushSaveNow = useCallback(() => {
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    const ts = savePlannerState(stateRef.current);
    if (ts !== null) {
      setLastSavedAt(ts);
    }
  }, []);

  // Request persistent storage once on mount
  useEffect(() => {
    void requestPersistentStorage().then((granted) => {
      if (granted !== null) {
        setStoragePersisted(granted);
      }
    });
  }, []);

  // Debounced 300ms save on state changes
  useEffect(() => {
    if (isFirstRenderRef.current) {
      isFirstRenderRef.current = false;
      return;
    }
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
    }
    saveTimerRef.current = window.setTimeout(() => {
      saveTimerRef.current = null;
      const ts = savePlannerState(stateRef.current);
      if (ts !== null) {
        setLastSavedAt(ts);
      }
    }, SAVE_DEBOUNCE_MS);
  }, [state]);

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

  // Keep theme attribute synced
  useEffect(() => {
    document.documentElement.setAttribute("data-theme", activeTheme);
  }, [activeTheme]);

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
      const current = prev.theme ?? getSystemDefaultTheme();
      const idx = THEME_ORDER.indexOf(current);
      const next = THEME_ORDER[(idx + 1) % THEME_ORDER.length];
      return { ...prev, theme: next };
    });
  }, []);

  const currentDay: DayData = state.days[selectedDate] ?? createEmptyDay();

  const updateDay = useCallback(
    (dateKey: string, updater: (prev: DayData) => DayData) => {
      setState((prev) => {
        const existing = prev.days[dateKey] ?? createEmptyDay();
        return {
          ...prev,
          days: {
            ...prev.days,
            [dateKey]: updater(existing),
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

  const handleOpenDayInToday = useCallback((dateKey: string) => {
    setSelectedDate(dateKey);
    setMonthViewIndex(parseDateKey(dateKey).getMonth());
    setActivePage("today");
  }, []);

  const handleChangeSelectedDate = useCallback((dateKey: string) => {
    setSelectedDate(dateKey);
    setMonthViewIndex(parseDateKey(dateKey).getMonth());
  }, []);

  const currentStickers = state.stickers[activePage] ?? [];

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
      const x = 18 + Math.round(Math.random() * 60);
      const y = 40 + Math.round(Math.random() * 180);
      const rotation = Math.round((Math.random() - 0.5) * 28);
      const newSticker: PlacedSticker = {
        id: makeId("stk"),
        emoji,
        x,
        y,
        size: 52,
        rotation,
      };
      setState((prev) => ({
        ...prev,
        stickers: {
          ...prev.stickers,
          [activePage]: [...(prev.stickers[activePage] ?? []), newSticker],
        },
      }));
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
    const todayData = latestState.days[selectedDate] ?? createEmptyDay();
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

    const sortedDayKeys = Object.keys(latestState.days).sort();
    for (const dk of sortedDayKeys) {
      const found = latestState.days[dk]?.todos?.find((t) => !t.done);
      if (found) {
        setSelectedDate(dk);
        setMonthViewIndex(parseDateKey(dk).getMonth());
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
  }, [selectedDate]);

  const handlePlanMyWeek = useCallback(() => {
    setMonthViewIndex(parseDateKey(selectedDate).getMonth());
    setActivePage("month");
  }, [selectedDate]);

  const handleOpenChat = useCallback(() => {
    setChatOpen(true);
  }, []);

  const handleRestoreBackup = useCallback((restored: PlannerState) => {
    setState(restored);
    const ts = savePlannerState(restored);
    if (ts !== null) {
      setLastSavedAt(ts);
    }
  }, []);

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
          paddingLeft: "max(0.75rem, env(safe-area-inset-left))",
          paddingRight: "max(0.75rem, env(safe-area-inset-right))",
        }}
        className="md:hidden bg-[var(--bg-binder)] border-b border-[var(--border-paper)] pb-1.5 flex items-center justify-between gap-2"
      >
        <span className="font-hand text-2xl font-bold leading-none whitespace-nowrap">
          Dear Me
        </span>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={cycleTheme}
            aria-label={`Switch theme (current: ${THEME_LABELS[activeTheme]})`}
            className="min-h-[44px] min-w-[44px] px-2.5 py-1 rounded-md border border-[var(--border-paper)] bg-[var(--bg-paper)] text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap"
          >
            <Palette className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
            <span>colors</span>
          </button>
          <button
            type="button"
            onClick={() => setStickerTrayOpen((v) => !v)}
            aria-expanded={stickerTrayOpen}
            aria-label="Open sticker stash"
            className="min-h-[44px] min-w-[44px] px-2.5 py-1 rounded-md border border-[var(--border-paper)] bg-[var(--bg-paper)] text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap"
          >
            <Sticker className="w-3.5 h-3.5 text-[var(--accent-secondary)]" />
            <span>stickers</span>
          </button>
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            aria-label="Open settings and backup"
            className="min-h-[44px] min-w-[44px] px-2.5 py-1 rounded-md border border-[var(--border-paper)] bg-[var(--bg-paper)] text-xs font-bold flex items-center justify-center"
          >
            <Settings className="w-4 h-4 text-[var(--text-muted)]" />
          </button>
        </div>
      </header>

      <BinderNav activePage={activePage} onSelectPage={setActivePage} />

      {/* Main workspace column */}
      <div className="flex-1 min-w-0 flex flex-col min-h-dvh">
        {/* Desktop top utility bar */}
        <div className="hidden md:flex items-center justify-end gap-2 px-6 pt-4">
          <button
            type="button"
            onClick={cycleTheme}
            aria-label={`Cycle color theme (current: ${THEME_LABELS[activeTheme]})`}
            className="min-h-[44px] px-3.5 py-1.5 rounded-md border border-[var(--border-paper)] bg-[var(--bg-paper)] text-xs font-bold flex items-center gap-2 hover:bg-[var(--bg-paper-alt)] transition-colors"
          >
            <Palette className="w-4 h-4 text-[var(--accent-primary)]" />
            <span>colors: {THEME_LABELS[activeTheme]}</span>
          </button>
          <button
            type="button"
            onClick={() => setStickerTrayOpen((v) => !v)}
            aria-expanded={stickerTrayOpen}
            aria-label="Toggle sticker stash"
            className="min-h-[44px] px-3.5 py-1.5 rounded-md border border-[var(--border-paper)] bg-[var(--bg-paper)] text-xs font-bold flex items-center gap-2 hover:bg-[var(--bg-paper-alt)] transition-colors"
          >
            <Sticker className="w-4 h-4 text-[var(--accent-secondary)]" />
            <span>stickers</span>
          </button>
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            aria-label="Open settings and backup"
            className="min-h-[44px] px-3.5 py-1.5 rounded-md border border-[var(--border-paper)] bg-[var(--bg-paper)] text-xs font-bold flex items-center gap-2 hover:bg-[var(--bg-paper-alt)] transition-colors"
          >
            <Settings className="w-4 h-4 text-[var(--text-muted)]" />
            <span>settings</span>
          </button>
        </div>

        {/* Page canvas with sticker overlay */}
        <main
          ref={pageCanvasRef}
          className="relative flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-4 pb-32 sm:pb-20"
        >
          <StickerCanvasLayer
            stickers={currentStickers}
            containerRef={pageCanvasRef}
            onCommitStickers={updatePageStickers}
            onRemoveSticker={handleRemoveSticker}
          />

          <StickerTray
            open={stickerTrayOpen}
            onClose={() => setStickerTrayOpen(false)}
            onDropSticker={handleDropSticker}
            stickerCount={currentStickers.length}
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
                {rescueBanner.todoText && (
                  <button
                    type="button"
                    onClick={() => {
                      setChatInitialPrompt(
                        `Help me start and finish this to-do today: "${rescueBanner.todoText}"`
                      );
                      setChatOpen(true);
                    }}
                    style={{
                      backgroundColor: "var(--accent-primary)",
                      color: "var(--accent-primary-ink)",
                    }}
                    className="min-h-[44px] px-3 py-1.5 rounded-md text-xs font-bold"
                  >
                    help me start it
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setRescueBanner(null);
                    setHighlightedTodoId(null);
                  }}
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
              selectedDate={selectedDate}
              onChangeDate={handleChangeSelectedDate}
              userName={state.userName}
              onChangeUserName={(name) =>
                setState((prev) => ({ ...prev, userName: name }))
              }
              dayData={currentDay}
              onUpdateDay={(updater) => updateDay(selectedDate, updater)}
              highlightedTodoId={highlightedTodoId}
            />
          )}

          {activePage === "month" && (
            <MonthPage
              monthIndex={monthViewIndex}
              onChangeMonth={setMonthViewIndex}
              selectedDate={selectedDate}
              days={state.days}
              onOpenDay={handleOpenDayInToday}
            />
          )}

          {activePage === "year" && (
            <YearPage
              goals={state.goals}
              onChangeGoals={(goals) => setState((prev) => ({ ...prev, goals }))}
            />
          )}

          {activePage === "track" && (
            <TrackPage
              habits={state.habits}
              onChangeHabits={(habits) =>
                setState((prev) => ({ ...prev, habits }))
              }
              days={state.days}
              monthIndex={monthViewIndex}
              onChangeMonth={setMonthViewIndex}
              onOpenDay={handleOpenDayInToday}
            />
          )}

          {activePage === "lists" && (
            <ListsPage lists={state.lists} onUpdateList={handleUpdateList} />
          )}

          {activePage === "hella" && (
            <HellaPage
              selectedDate={selectedDate}
              onChangeDate={handleChangeSelectedDate}
              diaryText={currentDay.diary}
              onChangeDiary={handleDiaryChange}
            />
          )}

          {activePage === "drawer" && (
            <DrawerPage
              items={state.drawer}
              onChangeItems={(drawer) =>
                setState((prev) => ({ ...prev, drawer }))
              }
            />
          )}

          {activePage === "wrapped" && (
            <WrappedPage
              state={state}
              onChangeThemeFor2027={(themeFor2027) =>
                setState((prev) => ({ ...prev, themeFor2027 }))
              }
            />
          )}

          {activePage === "countdowns" && (
            <CountdownsPage
              countdowns={state.countdowns}
              onChangeCountdowns={(countdowns) =>
                setState((prev) => ({ ...prev, countdowns }))
              }
            />
          )}
        </main>

        <BottomDock
          onQuickAddTodo={handleQuickAddTodo}
          onPlanMyWeek={handlePlanMyWeek}
          onRescueToday={handleRescueToday}
          onOpenChat={handleOpenChat}
        />
      </div>

      <AskPlannerModal
        open={chatOpen}
        onClose={() => setChatOpen(false)}
        selectedDate={selectedDate}
        state={state}
        initialPrompt={chatInitialPrompt}
        onClearInitialPrompt={() => setChatInitialPrompt(null)}
      />

      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        state={state}
        lastSavedAt={lastSavedAt}
        storagePersisted={storagePersisted}
        onRestoreBackup={handleRestoreBackup}
      />
    </div>
  );
}
