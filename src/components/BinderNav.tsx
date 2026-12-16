import React from "react";
import { PageId } from "../types";

export interface NavTab {
  id: PageId;
  label: string;
  tapeBg: string;
  tapeFg: string;
  tilt: string;
}

export const NAV_TABS: NavTab[] = [
  { id: "today", label: "Today", tapeBg: "#ff4fa3", tapeFg: "#0d0a14", tilt: "-rotate-1" },
  { id: "month", label: "Month", tapeBg: "#cbb2ff", tapeFg: "#0d0a14", tilt: "rotate-1" },
  { id: "year", label: "Year", tapeBg: "#7b3fe4", tapeFg: "#fff7fc", tilt: "-rotate-1" },
  { id: "track", label: "Track", tapeBg: "#ffc2dd", tapeFg: "#0d0a14", tilt: "rotate-1" },
  { id: "lists", label: "Lists", tapeBg: "#4b1d8f", tapeFg: "#fff7fc", tilt: "-rotate-1" },
  { id: "hella", label: "Hella", tapeBg: "#ff4fa3", tapeFg: "#0d0a14", tilt: "rotate-1" },
  { id: "drawer", label: "Junk Drawer", tapeBg: "#cbb2ff", tapeFg: "#0d0a14", tilt: "-rotate-1" },
  { id: "wrapped", label: "Wrapped", tapeBg: "#7b3fe4", tapeFg: "#fff7fc", tilt: "rotate-1" },
  { id: "countdowns", label: "Countdowns", tapeBg: "#ffc2dd", tapeFg: "#0d0a14", tilt: "-rotate-1" },
];

interface BinderNavProps {
  activePage: PageId;
  onSelectPage: (page: PageId) => void;
}

export const BinderNav: React.FC<BinderNavProps> = React.memo(({
  activePage,
  onSelectPage,
}) => {
  return (
    <>
      {/* Mobile: horizontally scrollable tape-label top bar */}
      <nav
        aria-label="Planner sections"
        className="md:hidden bg-[var(--bg-binder)] border-b border-[var(--border-paper)] px-3 py-2"
      >
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5">
          {NAV_TABS.map((tab) => {
            const isActive = activePage === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onSelectPage(tab.id)}
                aria-current={isActive ? "page" : undefined}
                style={{
                  backgroundColor: isActive ? tab.tapeBg : "var(--bg-paper)",
                  color: isActive ? tab.tapeFg : "var(--text-primary)",
                  borderColor: isActive ? tab.tapeBg : "var(--border-paper)",
                }}
                className={`min-h-[44px] min-w-[44px] px-3.5 py-1.5 rounded-sm border text-sm font-hand font-bold whitespace-nowrap shrink-0 transition-transform ${
                  isActive ? "scale-[1.03] shadow-sm" : "opacity-85 hover:opacity-100"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </nav>

      {/* Desktop: Ring-binder left sidebar with metal rings & tape-label tabs */}
      <aside
        aria-label="Planner binder navigation"
        className="hidden md:flex flex-col w-56 lg:w-60 shrink-0 bg-[var(--bg-binder)] border-r border-[var(--border-paper)] relative select-none"
      >
        {/* Binder rings along the right spine */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-[-11px] top-0 bottom-0 flex flex-col justify-evenly py-8 z-20"
        >
          {Array.from({ length: 7 }).map((_, i) => (
            <div key={i} className="flex items-center">
              <div className="w-5 h-3.5 rounded-full border-2 border-[#cbb2ff] bg-gradient-to-b from-[#fff7fc] via-[#cbb2ff] to-[#4b1d8f] shadow-md" />
            </div>
          ))}
        </div>

        <div className="sticky top-0 pt-6 pb-8 px-4 flex flex-col gap-5">
          <div className="pr-2">
            <p className="font-hand text-3xl font-bold text-[var(--text-primary)] leading-none">
              Dear Me
            </p>
            <p className="text-xs text-[var(--text-muted)] mt-1">
              2027 planner &amp; junk journal
            </p>
          </div>

          <nav aria-label="Planner sections" className="flex flex-col gap-2 pr-3">
            {NAV_TABS.map((tab) => {
              const isActive = activePage === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onSelectPage(tab.id)}
                  aria-current={isActive ? "page" : undefined}
                  style={{
                    backgroundColor: isActive ? tab.tapeBg : "var(--bg-paper)",
                    color: isActive ? tab.tapeFg : "var(--text-primary)",
                    borderColor: isActive ? "transparent" : "var(--border-paper)",
                  }}
                  className={`w-full min-h-[44px] px-3.5 py-2 text-left rounded-r-md rounded-l-sm border transition-all flex items-center justify-between gap-2 whitespace-nowrap ${
                    isActive
                      ? `${tab.tilt} translate-x-2 shadow-md font-bold`
                      : "hover:translate-x-1 opacity-90 hover:opacity-100"
                  }`}
                >
                  <span className="font-hand text-xl leading-none">{tab.label}</span>
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="text-xs font-typewriter opacity-80"
                    >
                      ←
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>
      </aside>
    </>
  );
});
