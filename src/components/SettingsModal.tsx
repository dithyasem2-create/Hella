import React, { useRef, useState } from "react";
import { Download, Smartphone, Upload, X } from "lucide-react";
import { CurrencyCode, PlannerState } from "../types";
import { BackupSummary, buildBackupPayload, parseBackupJson } from "../utils/storage";
import { CURRENCY_OPTIONS, getCurrencyConfig } from "../utils/money";
import { useOnlineStatus, usePWAInstall } from "../hooks/usePWAInstall";
import {
  formatReadableDate,
  getQuickJan1DateKey,
  getWindowEndDate,
  isValidDateKey,
} from "../utils/dates";

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  state: PlannerState;
  startDate: string;
  onChangeStartDate: (dateKey: string) => void;
  currency: CurrencyCode;
  onChangeCurrency: (code: CurrencyCode) => void;
  lastSavedAt: number | null;
  storagePersisted: boolean | null;
  onRestoreBackup: (restored: PlannerState) => void;
}

function formatSavedTime(ts: number | null): string {
  if (!ts) return "not saved yet";
  try {
    return new Date(ts).toLocaleTimeString([], {
      hour: "numeric",
      minute: "2-digit",
      second: "2-digit",
    });
  } catch {
    return "saved";
  }
}

export const SettingsModal: React.FC<SettingsModalProps> = React.memo(({
  open,
  onClose,
  state,
  startDate,
  onChangeStartDate,
  currency,
  onChangeCurrency,
  lastSavedAt,
  storagePersisted,
  onRestoreBackup,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [pendingImport, setPendingImport] = useState<{
    state: PlannerState;
    summary: BackupSummary;
    fileName: string;
  } | null>(null);
  const [statusMessage, setStatusMessage] = useState<{
    type: "ok" | "error";
    text: string;
  } | null>(null);
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const isOnline = useOnlineStatus();

  if (!open) return null;

  const handleExport = () => {
    try {
      const payload = buildBackupPayload(state, startDate);
      const blob = new Blob([JSON.stringify(payload, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      const todayStamp = new Date().toISOString().slice(0, 10);
      a.href = url;
      a.download = `plan-it-hella-backup-${todayStamp}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setStatusMessage({ type: "ok", text: "Backup JSON downloaded." });
    } catch {
      setStatusMessage({
        type: "error",
        text: "Could not export backup file.",
      });
    }
  };

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    try {
      const text = await file.text();
      const result = parseBackupJson(text);
      if (!result.ok) {
        setPendingImport(null);
        setStatusMessage({ type: "error", text: result.error });
        return;
      }
      setStatusMessage(null);
      setPendingImport({
        state: result.state,
        summary: result.summary,
        fileName: file.name,
      });
    } catch {
      setStatusMessage({
        type: "error",
        text: "Failed to read the selected backup file.",
      });
    }
  };

  const confirmRestore = () => {
    if (!pendingImport) return;
    onRestoreBackup(pendingImport.state);
    setPendingImport(null);
    setStatusMessage({
      type: "ok",
      text: "Backup restored and saved to this device.",
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Settings and backup"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          paddingBottom: "max(1rem, env(safe-area-inset-bottom))",
        }}
        className="paper-card w-full sm:max-w-lg max-h-[88dvh] overflow-y-auto rounded-t-2xl sm:rounded-2xl p-4 sm:p-6 space-y-5"
      >
        <div className="flex items-center justify-between gap-3 border-b border-[var(--border-paper)] pb-3">
          <div>
            <h2 className="font-hand text-3xl font-bold leading-none">
              settings &amp; backup
            </h2>
            <p className="text-xs text-[var(--text-muted)] mt-1 tabular-nums">
              last saved: {formatSavedTime(lastSavedAt)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-md border border-[var(--border-paper)] bg-[var(--bg-paper-alt)]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Start date section */}
        <section className="space-y-3">
          <h3 className="font-hand text-2xl font-bold leading-none">
            planner start date
          </h3>
          <label
            htmlFor="settings-start-date"
            className="block text-xs text-[var(--text-muted)] leading-relaxed"
          >
            When does your planner start?
          </label>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              id="settings-start-date"
              type="date"
              value={startDate}
              onChange={(e) => {
                const val = e.target.value;
                if (isValidDateKey(val)) {
                  onChangeStartDate(val);
                  setStatusMessage({
                    type: "ok",
                    text: `Planner start date updated to ${formatReadableDate(val)}.`,
                  });
                }
              }}
              aria-label="When does your planner start?"
              className="flex-1 min-w-0 min-h-[44px] px-3 py-2 text-sm rounded-md bg-[var(--input-bg)] border border-[var(--border-paper)] text-[var(--text-primary)]"
            />
            <button
              type="button"
              onClick={() => {
                const jan1 = getQuickJan1DateKey();
                onChangeStartDate(jan1);
                setStatusMessage({
                  type: "ok",
                  text: `Planner start date updated to ${formatReadableDate(jan1)}.`,
                });
              }}
              className="min-h-[44px] px-4 py-2 rounded-md border border-[var(--border-paper)] bg-[var(--bg-paper-alt)] font-bold text-sm hover:opacity-90 whitespace-nowrap"
            >
              Start on Jan 1
            </button>
          </div>
          <p className="text-xs text-[var(--text-muted)] tabular-nums leading-relaxed">
            active window: {formatReadableDate(startDate)} –{" "}
            {formatReadableDate(getWindowEndDate(startDate))} (365 days).
            changing this never deletes saved entries.
          </p>
        </section>

        {/* Currency section */}
        <section className="space-y-3 pt-3 border-t border-[var(--border-paper)]">
          <h3 className="font-hand text-2xl font-bold leading-none">
            currency
          </h3>
          <label
            htmlFor="settings-currency"
            className="block text-xs text-[var(--text-muted)] leading-relaxed"
          >
            Display currency for the Money ledger (defaults to Indian Rupee ₹).
          </label>
          <select
            id="settings-currency"
            value={currency}
            onChange={(e) => {
              const next = e.target.value as CurrencyCode;
              onChangeCurrency(next);
              const cfg = getCurrencyConfig(next);
              setStatusMessage({
                type: "ok",
                text: `Currency updated to ${cfg.label}.`,
              });
            }}
            aria-label="Display currency"
            className="w-full min-h-[44px] px-3 py-2 text-sm rounded-md bg-[var(--input-bg)] border border-[var(--border-paper)] text-[var(--text-primary)]"
          >
            {CURRENCY_OPTIONS.map((opt) => (
              <option key={opt.code} value={opt.code}>
                {opt.label}
              </option>
            ))}
          </select>
        </section>

        {/* Backup section */}
        <section className="space-y-3 pt-3 border-t border-[var(--border-paper)]">
          <h3 className="font-hand text-2xl font-bold leading-none">
            backup &amp; restore
          </h3>
          <p className="text-xs text-[var(--text-muted)] leading-relaxed">
            everything is stored locally on this device
            {storagePersisted === true ? " (persistent storage granted)" : ""}.
            export a backup file anytime to move or safeguard your planner
            (including your start date, currency, and money entries).
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={handleExport}
              style={{
                backgroundColor: "var(--accent-primary)",
                color: "var(--accent-primary-ink)",
              }}
              className="min-h-[44px] px-4 py-2 rounded-md font-bold text-sm flex items-center justify-center gap-2 hover:opacity-90"
            >
              <Download className="w-4 h-4" />
              <span>Export backup</span>
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="min-h-[44px] px-4 py-2 rounded-md border border-[var(--border-paper)] bg-[var(--bg-paper-alt)] font-bold text-sm flex items-center justify-center gap-2 hover:opacity-90"
            >
              <Upload className="w-4 h-4 text-[var(--accent-secondary)]" />
              <span>Import backup</span>
            </button>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleFileSelected}
            aria-label="Select backup JSON file"
            className="hidden"
          />

          {pendingImport && (
            <div className="p-3.5 rounded-lg border border-[var(--accent-primary)] bg-[var(--bg-paper-alt)] space-y-2.5">
              <p className="text-sm font-bold">
                Restore from &ldquo;{pendingImport.fileName}&rdquo;?
              </p>
              <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                This will replace your current planner data with{" "}
                {pendingImport.summary.startDate
                  ? `start date ${formatReadableDate(pendingImport.summary.startDate)}, `
                  : ""}
                {pendingImport.summary.daysCount} day records,{" "}
                {pendingImport.summary.goalsCount} goals,{" "}
                {pendingImport.summary.habitsCount} habits,{" "}
                {pendingImport.summary.drawerCount} drawer items,{" "}
                {pendingImport.summary.countdownsCount} countdowns, and{" "}
                {pendingImport.summary.moneyCount} money entries.
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={confirmRestore}
                  style={{
                    backgroundColor: "var(--accent-primary)",
                    color: "var(--accent-primary-ink)",
                  }}
                  className="min-h-[44px] px-4 py-2 rounded-md text-xs font-bold"
                >
                  Yes, replace my data
                </button>
                <button
                  type="button"
                  onClick={() => setPendingImport(null)}
                  className="min-h-[44px] px-4 py-2 rounded-md border border-[var(--border-paper)] bg-[var(--bg-paper)] text-xs font-bold"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          {statusMessage && (
            <p
              role="status"
              className={`text-xs p-2.5 rounded-md border ${
                statusMessage.type === "error"
                  ? "border-[#ff4fa3] bg-[#ff4fa3]/15"
                  : "border-[var(--accent-secondary)] bg-[var(--bg-paper-alt)]"
              }`}
            >
              {statusMessage.text}
            </p>
          )}
        </section>

        {/* Install app & offline status */}
        <section className="space-y-3 pt-3 border-t border-[var(--border-paper)]">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-hand text-2xl font-bold leading-none">
              phone app
            </h3>
            <span className="text-xs text-[var(--text-muted)]">
              {isOnline ? "online · cached offline" : "offline mode active"}
            </span>
          </div>

          {isInstalled ? (
            <p className="text-xs text-[var(--text-muted)]">
              Plan It Hella is running as an installed app.
            </p>
          ) : isInstallable ? (
            <button
              type="button"
              onClick={() => void install()}
              style={{
                backgroundColor: "var(--accent-secondary)",
                color: "var(--accent-secondary-ink)",
              }}
              className="w-full min-h-[44px] px-4 py-2 rounded-md font-bold text-sm flex items-center justify-center gap-2"
            >
              <Smartphone className="w-4 h-4" />
              <span>Install Plan It Hella app</span>
            </button>
          ) : isIOS ? (
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => setShowIOSGuide((v) => !v)}
                className="w-full min-h-[44px] px-4 py-2 rounded-md border border-[var(--border-paper)] bg-[var(--bg-paper-alt)] font-bold text-sm flex items-center justify-center gap-2"
              >
                <Smartphone className="w-4 h-4 text-[var(--accent-primary)]" />
                <span>How to install on iPhone / iPad</span>
              </button>
              {showIOSGuide && (
                <p className="text-xs text-[var(--text-muted)] p-3 rounded-md bg-[var(--bg-paper-alt)] border border-[var(--border-paper)] leading-relaxed">
                  1. Tap the <strong>Share</strong> button in Safari.
                  <br />
                  2. Scroll down and tap <strong>Add to Home Screen</strong>.
                </p>
              )}
            </div>
          ) : (
            <p className="text-xs text-[var(--text-muted)]">
              Use your browser&apos;s &ldquo;Install app&rdquo; or &ldquo;Add to Home Screen&rdquo; menu to install Plan It Hella for offline use.
            </p>
          )}
        </section>
      </div>
    </div>
  );
});
