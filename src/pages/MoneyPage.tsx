import React, {
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowLeft,
  ArrowUpRight,
  Calendar,
  CheckCircle2,
  ChevronRight,
  CircleDot,
  Clock,
  Coins,
  Pencil,
  Plus,
  Scale,
  Search,
  Trash2,
  Undo2,
  Users,
  X,
} from "lucide-react";
import { CurrencyCode, MoneyDirection, MoneyEntry } from "../types";
import {
  formatReadableDate,
  getTodayDateKey,
  isValidDateKey,
} from "../utils/dates";
import {
  cleanPersonName,
  computeMoneyTotals,
  formatMoney,
  getCurrencyConfig,
  getMoneyStatus,
  getPaidMinor,
  getRemainingMinor,
  minorToInputString,
  MoneyStatus,
  normalizePersonKey,
  parseAmountToMinor,
} from "../utils/money";
import { makeId } from "../utils/storage";
import { RansomTitle } from "../components/RansomTitle";
import { WashiCard } from "../components/WashiCard";
import { MoneyEntryDraft, MoneyEntryModal } from "../components/MoneyEntryModal";

interface MoneyPageProps {
  money: MoneyEntry[];
  currency: CurrencyCode;
  onChangeMoney: (next: MoneyEntry[]) => void;
}

type MoneyTab = "receive" | "give" | "people";
type MoneyFilter = "pending" | "settled" | "all";
type MoneySort = "newest" | "due" | "amount";

const PAGE_SIZE = 60;

interface PersonSummary {
  key: string;
  name: string;
  receiveRemaining: number;
  giveRemaining: number;
  /** receiveRemaining - giveRemaining */
  net: number;
  openCount: number;
  totalCount: number;
  hasOverdue: boolean;
  entries: MoneyEntry[];
}

const StatusBadge: React.FC<{ status: MoneyStatus }> = React.memo(({ status }) => {
  if (status === "overdue") {
    return (
      <span
        style={{ backgroundColor: "#ff4fa3", color: "#0d0a14" }}
        className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-bold whitespace-nowrap border border-[#0d0a14]/20"
      >
        <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>overdue</span>
      </span>
    );
  }
  if (status === "partly paid") {
    return (
      <span
        style={{ backgroundColor: "#7b3fe4", color: "#fff7fc" }}
        className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-bold whitespace-nowrap"
      >
        <CircleDot className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>partly paid</span>
      </span>
    );
  }
  if (status === "settled") {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-bold whitespace-nowrap bg-[var(--bg-paper-alt)] text-[var(--text-primary)] border border-[var(--border-paper)]">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>settled</span>
      </span>
    );
  }
  return (
    <span
      style={{ backgroundColor: "#cbb2ff", color: "#0d0a14" }}
      className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-bold whitespace-nowrap"
    >
      <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>pending</span>
    </span>
  );
});

interface MoneyEntryRowProps {
  entry: MoneyEntry;
  currency: CurrencyCode;
  currencySymbol: string;
  todayKey: string;
  showDirection?: boolean;
  onRecordPayment: (entryId: string, amountMinor: number, date: string) => void;
  onMarkSettled: (entryId: string) => void;
  onDeletePayment: (entryId: string, paymentId: string) => void;
  onEdit: (entry: MoneyEntry) => void;
  onDelete: (entryId: string) => void;
}

const MoneyEntryRow: React.FC<MoneyEntryRowProps> = React.memo(
  ({
    entry,
    currency,
    currencySymbol,
    todayKey,
    showDirection = false,
    onRecordPayment,
    onMarkSettled,
    onDeletePayment,
    onEdit,
    onDelete,
  }) => {
    const [payingOpen, setPayingOpen] = useState(false);
    const [payAmount, setPayAmount] = useState("");
    const [payDate, setPayDate] = useState(todayKey);
    const [payError, setPayError] = useState<string | null>(null);
    const [confirmDelete, setConfirmDelete] = useState(false);

    const paid = getPaidMinor(entry);
    const remaining = getRemainingMinor(entry);
    const status = getMoneyStatus(entry, todayKey);
    const isSettled = status === "settled";
    const isOverdue = status === "overdue";

    useEffect(() => {
      if (isSettled && payingOpen) {
        setPayingOpen(false);
        setPayError(null);
      }
    }, [isSettled, payingOpen]);

    const sortedPayments = useMemo(() => {
      if (entry.payments.length <= 1) return entry.payments;
      return [...entry.payments].sort((a, b) => {
        if (a.date !== b.date) return b.date.localeCompare(a.date);
        return b.createdAt - a.createdAt;
      });
    }, [entry.payments]);

    const handleTogglePay = () => {
      if (!payingOpen) {
        setPayAmount("");
        setPayDate(todayKey);
        setPayError(null);
      }
      setPayingOpen((v) => !v);
    };

    const handleSubmitPayment = (e: React.FormEvent) => {
      e.preventDefault();
      const parsed = parseAmountToMinor(payAmount, currency);
      if (parsed.ok === false) {
        setPayError(parsed.error);
        return;
      }
      if (parsed.minor > remaining) {
        setPayError(
          `Payment cannot exceed remaining balance (${formatMoney(remaining, currency)}).`
        );
        return;
      }
      if (!isValidDateKey(payDate)) {
        setPayError("Please choose a valid payment date.");
        return;
      }
      setPayError(null);
      setPayAmount("");
      setPayingOpen(false);
      onRecordPayment(entry.id, parsed.minor, payDate);
    };

    const trimmedSymbol = currencySymbol.trim();

    return (
      <article
        data-testid="money-entry"
        data-entry-id={entry.id}
        data-status={status}
        className={`list-row-opt paper-card rounded-xl p-4 space-y-3 ${
          isOverdue ? "overdue-card" : ""
        } ${isSettled ? "opacity-85" : ""}`}
      >
        {/* Top line: person + badges + amounts */}
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2.5">
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-hand text-2xl sm:text-[26px] font-bold leading-tight text-[var(--text-primary)] break-words">
                {entry.person}
              </h3>
              <StatusBadge status={status} />
              {showDirection && (
                <span
                  style={
                    entry.direction === "give"
                      ? { backgroundColor: "#4b1d8f", color: "#fff7fc" }
                      : undefined
                  }
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-bold whitespace-nowrap ${
                    entry.direction === "receive"
                      ? "bg-[var(--bg-paper-alt)] text-[var(--text-primary)] border border-[var(--border-paper)]"
                      : ""
                  }`}
                >
                  {entry.direction === "receive" ? (
                    <>
                      <ArrowDownLeft className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>they owe me</span>
                    </>
                  ) : (
                    <>
                      <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>I owe them</span>
                    </>
                  )}
                </span>
              )}
            </div>

            {entry.note && (
              <p className="text-sm text-[var(--text-primary)] break-words leading-snug">
                {entry.note}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[var(--text-muted)] tabular-nums">
              <span className="inline-flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>
                  {entry.direction === "receive" ? "given" : "borrowed"}{" "}
                  {formatReadableDate(entry.date)}
                </span>
              </span>
              {entry.dueDate && (
                <span
                  className={`inline-flex items-center gap-1 ${
                    isOverdue ? "font-bold text-[var(--text-primary)]" : ""
                  }`}
                >
                  {isOverdue ? (
                    <AlertTriangle
                      className="w-3.5 h-3.5 shrink-0 text-[#ff4fa3]"
                      aria-hidden="true"
                    />
                  ) : (
                    <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  )}
                  <span>
                    due {formatReadableDate(entry.dueDate)}
                    {isOverdue ? " (overdue)" : ""}
                  </span>
                </span>
              )}
            </div>
          </div>

          {/* Amounts block */}
          <div className="sm:text-right shrink-0 flex sm:flex-col items-baseline sm:items-end justify-between gap-1 pt-1 sm:pt-0 border-t sm:border-t-0 border-[var(--border-paper)]">
            <div>
              <span className="text-xs text-[var(--text-muted)] mr-1.5">amount:</span>
              <span className="font-hand text-2xl sm:text-3xl font-bold text-[var(--text-primary)] tabular-nums leading-none">
                {formatMoney(entry.amountMinor, currency)}
              </span>
            </div>
            <p className="text-xs font-bold tabular-nums text-[var(--text-muted)]">
              {isSettled ? (
                <>
                  remaining: <span className="text-[var(--text-primary)]">{formatMoney(0, currency)}</span>
                </>
              ) : (
                <>
                  remaining:{" "}
                  <span className="text-[var(--text-primary)]">
                    {formatMoney(remaining, currency)}
                  </span>
                  {paid > 0 && ` (paid ${formatMoney(paid, currency)})`}
                </>
              )}
            </p>
          </div>
        </div>

        {/* Action buttons */}
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[var(--border-paper)]">
          {!isSettled && (
            <>
              <button
                type="button"
                onClick={handleTogglePay}
                aria-expanded={payingOpen}
                style={{
                  backgroundColor: "var(--accent-primary)",
                  color: "var(--accent-primary-ink)",
                }}
                className="min-h-[44px] px-3 py-1.5 rounded-md text-xs font-bold flex items-center gap-1.5 hover:opacity-90"
              >
                <Coins className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Record payment</span>
              </button>
              <button
                type="button"
                onClick={() => onMarkSettled(entry.id)}
                className="min-h-[44px] px-3 py-1.5 rounded-md border border-[var(--border-paper)] bg-[var(--bg-paper-alt)] text-xs font-bold flex items-center gap-1.5 hover:opacity-90"
              >
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Mark settled</span>
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => onEdit(entry)}
            aria-label={`Edit entry for ${entry.person}`}
            className="min-h-[44px] px-3 py-1.5 rounded-md border border-[var(--border-paper)] bg-[var(--bg-paper)] text-xs font-bold flex items-center gap-1.5 hover:bg-[var(--bg-paper-alt)]"
          >
            <Pencil className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Edit</span>
          </button>
          <button
            type="button"
            onClick={() => setConfirmDelete((v) => !v)}
            aria-expanded={confirmDelete}
            aria-label={`Delete entry for ${entry.person}`}
            className="min-h-[44px] px-3 py-1.5 rounded-md border border-[var(--border-paper)] bg-[var(--bg-paper)] text-xs font-bold flex items-center gap-1.5 hover:bg-[var(--bg-paper-alt)]"
          >
            <Trash2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Delete</span>
          </button>
        </div>

        {/* Inline record payment form */}
        {payingOpen && !isSettled && (
          <form
            onSubmit={handleSubmitPayment}
            noValidate
            className="p-3 rounded-lg bg-[var(--bg-paper-alt)] border border-[var(--border-paper)] space-y-2.5"
          >
            <p className="text-xs font-bold text-[var(--text-muted)] tabular-nums">
              record payment · remaining {formatMoney(remaining, currency)}
            </p>
            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1 min-w-0 flex items-center">
                <span
                  aria-hidden="true"
                  className="absolute left-3 text-sm font-bold text-[var(--text-muted)] pointer-events-none"
                >
                  {trimmedSymbol}
                </span>
                <input
                  type="text"
                  inputMode="decimal"
                  autoComplete="off"
                  value={payAmount}
                  onChange={(e) => {
                    setPayAmount(e.target.value);
                    if (payError) setPayError(null);
                  }}
                  placeholder={`up to ${minorToInputString(remaining)}`}
                  aria-label="Payment amount"
                  className={`w-full min-h-[44px] ${
                    trimmedSymbol.length > 2 ? "pl-14" : "pl-9"
                  } pr-3 py-2 text-sm tabular-nums rounded-md bg-[var(--input-bg)] border border-[var(--border-paper)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)]/55`}
                />
              </div>
              <input
                type="date"
                value={payDate}
                onChange={(e) => {
                  setPayDate(e.target.value);
                  if (payError) setPayError(null);
                }}
                aria-label="Payment date"
                className="min-h-[44px] px-3 py-2 text-sm rounded-md bg-[var(--input-bg)] border border-[var(--border-paper)] text-[var(--text-primary)]"
              />
              <div className="flex items-center gap-1.5">
                <button
                  type="submit"
                  style={{
                    backgroundColor: "var(--accent-primary)",
                    color: "var(--accent-primary-ink)",
                  }}
                  className="min-h-[44px] px-3.5 py-2 rounded-md text-xs font-bold whitespace-nowrap"
                >
                  Save payment
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPayingOpen(false);
                    setPayError(null);
                  }}
                  className="min-h-[44px] px-3 py-2 rounded-md border border-[var(--border-paper)] bg-[var(--bg-paper)] text-xs font-bold"
                >
                  Cancel
                </button>
              </div>
            </div>
            {payError && (
              <p
                role="alert"
                className="text-xs p-2 rounded border border-[#ff4fa3] bg-[#ff4fa3]/15 font-bold"
              >
                {payError}
              </p>
            )}
          </form>
        )}

        {/* Inline delete confirmation */}
        {confirmDelete && (
          <div
            role="group"
            aria-label={`Confirm deleting entry for ${entry.person}`}
            className="p-3 rounded-lg bg-[var(--bg-paper-alt)] border border-[#ff4fa3] flex flex-wrap items-center justify-between gap-2.5"
          >
            <p className="text-xs font-bold">
              Delete this entry for {entry.person}? This cannot be undone.
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onDelete(entry.id)}
                style={{ backgroundColor: "#ff4fa3", color: "#0d0a14" }}
                className="min-h-[44px] px-3.5 py-1.5 rounded-md text-xs font-bold"
              >
                Yes, delete
              </button>
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="min-h-[44px] px-3.5 py-1.5 rounded-md border border-[var(--border-paper)] bg-[var(--bg-paper)] text-xs font-bold"
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {/* Payment history */}
        {sortedPayments.length > 0 && (
          <div className="pt-2 border-t border-[var(--border-paper)] space-y-1.5">
            <p className="text-xs font-bold text-[var(--text-muted)]">
              payment history ({sortedPayments.length})
            </p>
            <ul className="space-y-1">
              {sortedPayments.map((p) => (
                <li
                  key={p.id}
                  className="flex items-center justify-between gap-2 px-2.5 py-1 rounded-md bg-[var(--bg-paper-alt)] border border-[var(--border-paper)] text-xs tabular-nums"
                >
                  <span className="truncate">
                    <strong className="text-[var(--text-primary)]">
                      {formatMoney(p.amountMinor, currency)}
                    </strong>{" "}
                    <span className="text-[var(--text-muted)]">
                      on {formatReadableDate(p.date)}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => onDeletePayment(entry.id, p.id)}
                    aria-label={`Undo payment of ${formatMoney(p.amountMinor, currency)} on ${formatReadableDate(p.date)}`}
                    className="min-h-[44px] px-2.5 rounded-md text-xs font-bold text-[var(--text-primary)] hover:bg-[var(--bg-paper)] flex items-center gap-1 shrink-0"
                  >
                    <Undo2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Undo</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </article>
    );
  }
);

function formatPersonNetLine(
  person: PersonSummary,
  currency: CurrencyCode
): string {
  if (person.net > 0) {
    return `${person.name} owes you ${formatMoney(person.net, currency)}`;
  }
  if (person.net < 0) {
    return `you owe ${person.name} ${formatMoney(Math.abs(person.net), currency)}`;
  }
  return "all squared up";
}

export const MoneyPage: React.FC<MoneyPageProps> = React.memo(
  ({ money, currency, onChangeMoney }) => {
    const [todayKey, setTodayKey] = useState<string>(() => getTodayDateKey());
    const [activeTab, setActiveTab] = useState<MoneyTab>("receive");
    const [filter, setFilter] = useState<MoneyFilter>("pending");
    const [sortBy, setSortBy] = useState<MoneySort>("newest");
    const [searchQuery, setSearchQuery] = useState("");
    const deferredSearch = useDeferredValue(searchQuery);
    const [selectedPersonKey, setSelectedPersonKey] = useState<string | null>(null);
    const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

    const [modalOpen, setModalOpen] = useState(false);
    const [editingEntry, setEditingEntry] = useState<MoneyEntry | null>(null);
    const [modalDefaultDirection, setModalDefaultDirection] =
      useState<MoneyDirection>("receive");
    const [modalDefaultPerson, setModalDefaultPerson] = useState("");

    const moneyRef = useRef(money);
    moneyRef.current = money;

    // Keep todayKey fresh if app stays open across midnight
    useEffect(() => {
      const refreshToday = () => {
        const next = getTodayDateKey();
        setTodayKey((prev) => (prev === next ? prev : next));
      };
      const onVis = () => {
        if (document.visibilityState === "visible") refreshToday();
      };
      document.addEventListener("visibilitychange", onVis, { passive: true });
      window.addEventListener("focus", refreshToday, { passive: true });
      return () => {
        document.removeEventListener("visibilitychange", onVis);
        window.removeEventListener("focus", refreshToday);
      };
    }, []);

    // Reset slice pagination when view parameters change
    useEffect(() => {
      setVisibleCount(PAGE_SIZE);
    }, [activeTab, filter, sortBy, deferredSearch, selectedPersonKey]);

    const currencyCfg = useMemo(() => getCurrencyConfig(currency), [currency]);
    const totals = useMemo(() => computeMoneyTotals(money), [money]);

    const { existingPeople, canonicalMap } = useMemo(() => {
      const map = new Map<string, string>();
      // Iterate oldest-first so the original casing the user typed stays canonical
      const ordered = [...money].sort((a, b) => a.createdAt - b.createdAt);
      for (const entry of ordered) {
        const cleaned = cleanPersonName(entry.person);
        const key = normalizePersonKey(cleaned);
        if (key && !map.has(key)) {
          map.set(key, cleaned);
        }
      }
      const list = Array.from(map.values()).sort((a, b) =>
        a.localeCompare(b, undefined, { sensitivity: "base" })
      );
      return { existingPeople: list, canonicalMap: map };
    }, [money]);

    const canonicalMapRef = useRef(canonicalMap);
    canonicalMapRef.current = canonicalMap;

    const peopleSummaries = useMemo<PersonSummary[]>(() => {
      const byKey = new Map<string, PersonSummary>();
      for (const entry of money) {
        const key = normalizePersonKey(entry.person);
        if (!key) continue;
        let bucket = byKey.get(key);
        if (!bucket) {
          bucket = {
            key,
            name: canonicalMap.get(key) ?? entry.person,
            receiveRemaining: 0,
            giveRemaining: 0,
            net: 0,
            openCount: 0,
            totalCount: 0,
            hasOverdue: false,
            entries: [],
          };
          byKey.set(key, bucket);
        }
        const rem = getRemainingMinor(entry);
        const status = getMoneyStatus(entry, todayKey);
        if (entry.direction === "receive") {
          bucket.receiveRemaining += rem;
        } else {
          bucket.giveRemaining += rem;
        }
        bucket.net = bucket.receiveRemaining - bucket.giveRemaining;
        if (rem > 0) bucket.openCount += 1;
        if (status === "overdue") bucket.hasOverdue = true;
        bucket.totalCount += 1;
        bucket.entries.push(entry);
      }
      for (const bucket of byKey.values()) {
        bucket.entries.sort((a, b) => {
          const aOpen = getRemainingMinor(a) > 0 ? 0 : 1;
          const bOpen = getRemainingMinor(b) > 0 ? 0 : 1;
          if (aOpen !== bOpen) return aOpen - bOpen;
          if (a.date !== b.date) return b.date.localeCompare(a.date);
          return b.createdAt - a.createdAt;
        });
      }
      return Array.from(byKey.values()).sort((a, b) => {
        const absDiff = Math.abs(b.net) - Math.abs(a.net);
        if (absDiff !== 0) return absDiff;
        if (b.openCount !== a.openCount) return b.openCount - a.openCount;
        return a.name.localeCompare(b.name, undefined, { sensitivity: "base" });
      });
    }, [money, canonicalMap, todayKey]);

    const normalizedSearch = deferredSearch.trim().toLowerCase();

    const filteredPeople = useMemo(() => {
      if (!normalizedSearch) return peopleSummaries;
      return peopleSummaries.filter(
        (p) =>
          p.name.toLowerCase().includes(normalizedSearch) ||
          p.entries.some((e) => e.note.toLowerCase().includes(normalizedSearch))
      );
    }, [peopleSummaries, normalizedSearch]);

    const selectedPerson = useMemo(() => {
      if (!selectedPersonKey) return null;
      return peopleSummaries.find((p) => p.key === selectedPersonKey) ?? null;
    }, [peopleSummaries, selectedPersonKey]);

    useEffect(() => {
      if (selectedPersonKey && !selectedPerson) {
        setSelectedPersonKey(null);
      }
    }, [selectedPersonKey, selectedPerson]);

    const { listEntries, settledInTabCount, totalInTabCount } = useMemo(() => {
      if (activeTab === "people") {
        return { listEntries: [], settledInTabCount: 0, totalInTabCount: 0 };
      }
      let settledCount = 0;
      let totalCount = 0;
      const filtered: MoneyEntry[] = [];

      for (const entry of money) {
        if (entry.direction !== activeTab) continue;
        totalCount += 1;
        const settled = getRemainingMinor(entry) === 0;
        if (settled) settledCount += 1;

        if (filter === "pending" && settled) continue;
        if (filter === "settled" && !settled) continue;

        if (normalizedSearch) {
          const matchesName = entry.person.toLowerCase().includes(normalizedSearch);
          const matchesNote = entry.note.toLowerCase().includes(normalizedSearch);
          if (!matchesName && !matchesNote) continue;
        }
        filtered.push(entry);
      }

      filtered.sort((a, b) => {
        if (sortBy === "due") {
          const aDue = a.dueDate;
          const bDue = b.dueDate;
          if (aDue && bDue && aDue !== bDue) return aDue.localeCompare(bDue);
          if (aDue && !bDue) return -1;
          if (!aDue && bDue) return 1;
          return b.createdAt - a.createdAt;
        }
        if (sortBy === "amount") {
          const aVal =
            getRemainingMinor(a) > 0 ? getRemainingMinor(a) : a.amountMinor;
          const bVal =
            getRemainingMinor(b) > 0 ? getRemainingMinor(b) : b.amountMinor;
          if (bVal !== aVal) return bVal - aVal;
          return b.createdAt - a.createdAt;
        }
        // newest
        if (a.date !== b.date) return b.date.localeCompare(a.date);
        return b.createdAt - a.createdAt;
      });

      return {
        listEntries: filtered,
        settledInTabCount: settledCount,
        totalInTabCount: totalCount,
      };
    }, [money, activeTab, filter, sortBy, normalizedSearch]);

    const handleOpenAdd = useCallback(
      (prefillPerson = "", prefillDirection?: MoneyDirection) => {
        setEditingEntry(null);
        setModalDefaultDirection(
          prefillDirection ?? (activeTab === "give" ? "give" : "receive")
        );
        setModalDefaultPerson(prefillPerson);
        setModalOpen(true);
      },
      [activeTab]
    );

    const handleOpenEdit = useCallback((entry: MoneyEntry) => {
      setEditingEntry(entry);
      setModalDefaultDirection(entry.direction);
      setModalDefaultPerson(entry.person);
      setModalOpen(true);
    }, []);

    const handleCloseModal = useCallback(() => {
      setModalOpen(false);
    }, []);

    const handleSaveEntry = useCallback(
      (draft: MoneyEntryDraft, editingId?: string) => {
        const current = moneyRef.current;
        const key = normalizePersonKey(draft.person);
        const canonicalPerson =
          canonicalMapRef.current.get(key) ?? cleanPersonName(draft.person);

        if (editingId) {
          const next = current.map((entry) => {
            if (entry.id !== editingId) return entry;
            const paid = getPaidMinor(entry);
            if (draft.amountMinor < paid) return entry;
            const nextSettled = draft.amountMinor <= paid;
            return {
              ...entry,
              direction: draft.direction,
              person: canonicalPerson,
              amountMinor: draft.amountMinor,
              note: draft.note,
              date: draft.date,
              dueDate: draft.dueDate,
              settled: nextSettled,
              settledAt: nextSettled ? entry.settledAt ?? todayKey : undefined,
            };
          });
          onChangeMoney(next);
          return;
        }

        const newEntry: MoneyEntry = {
          id: makeId("mon"),
          direction: draft.direction,
          person: canonicalPerson,
          amountMinor: draft.amountMinor,
          note: draft.note,
          date: draft.date,
          dueDate: draft.dueDate,
          payments: [],
          settled: false,
          createdAt: Date.now(),
        };
        onChangeMoney([newEntry, ...current]);
      },
      [onChangeMoney, todayKey]
    );

    const handleRecordPayment = useCallback(
      (entryId: string, amountMinor: number, date: string) => {
        const next = moneyRef.current.map((entry) => {
          if (entry.id !== entryId) return entry;
          const remaining = getRemainingMinor(entry);
          if (amountMinor <= 0 || amountMinor > remaining) return entry;
          const payments = [
            ...entry.payments,
            {
              id: makeId("pay"),
              amountMinor,
              date,
              createdAt: Date.now(),
            },
          ];
          const paid = payments.reduce((sum, p) => sum + p.amountMinor, 0);
          const settled = paid >= entry.amountMinor;
          return {
            ...entry,
            payments,
            settled,
            settledAt: settled ? date : undefined,
          };
        });
        onChangeMoney(next);
      },
      [onChangeMoney]
    );

    const handleMarkSettled = useCallback(
      (entryId: string) => {
        const next = moneyRef.current.map((entry) => {
          if (entry.id !== entryId) return entry;
          const remaining = getRemainingMinor(entry);
          if (remaining <= 0) {
            return {
              ...entry,
              settled: true,
              settledAt: entry.settledAt ?? todayKey,
            };
          }
          const payments = [
            ...entry.payments,
            {
              id: makeId("pay"),
              amountMinor: remaining,
              date: todayKey,
              createdAt: Date.now(),
            },
          ];
          return {
            ...entry,
            payments,
            settled: true,
            settledAt: todayKey,
          };
        });
        onChangeMoney(next);
      },
      [onChangeMoney, todayKey]
    );

    const handleDeletePayment = useCallback(
      (entryId: string, paymentId: string) => {
        const next = moneyRef.current.map((entry) => {
          if (entry.id !== entryId) return entry;
          const payments = entry.payments.filter((p) => p.id !== paymentId);
          const paid = payments.reduce((sum, p) => sum + p.amountMinor, 0);
          const settled = paid >= entry.amountMinor;
          return {
            ...entry,
            payments,
            settled,
            settledAt: settled ? entry.settledAt : undefined,
          };
        });
        onChangeMoney(next);
      },
      [onChangeMoney]
    );

    const handleDeleteEntry = useCallback(
      (entryId: string) => {
        onChangeMoney(moneyRef.current.filter((entry) => entry.id !== entryId));
      },
      [onChangeMoney]
    );

    const handleSelectTab = (tab: MoneyTab) => {
      setActiveTab(tab);
      setSelectedPersonKey(null);
    };

    const netHeadline =
      totals.net > 0
        ? `you're owed ${formatMoney(totals.net, currency)}`
        : totals.net < 0
          ? `you owe ${formatMoney(Math.abs(totals.net), currency)}`
          : `all squared up (${formatMoney(0, currency)})`;

    const visibleListEntries = listEntries.slice(0, visibleCount);
    const hiddenBySliceCount = listEntries.length - visibleListEntries.length;

    return (
      <div className="space-y-6">
        {/* Header */}
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <RansomTitle text="MONEY" />
            <p className="font-hand text-xl text-[var(--text-muted)] mt-1">
              who owes you &amp; who you owe · saved on this device
            </p>
          </div>
          <button
            type="button"
            onClick={() => handleOpenAdd(selectedPerson?.name ?? "")}
            style={{
              backgroundColor: "var(--accent-primary)",
              color: "var(--accent-primary-ink)",
            }}
            className="min-h-[44px] px-4 py-2 rounded-md text-sm font-bold flex items-center gap-1.5 shadow-sm hover:opacity-90 shrink-0"
          >
            <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Add entry</span>
          </button>
        </header>

        {/* Always-visible top summary */}
        <section
          aria-label="Money summary"
          className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-4"
        >
          <WashiCard tapeColor="lavender" tapeTilt="left">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--text-muted)]">
              <ArrowDownLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>I will receive</span>
            </div>
            <p
              data-testid="summary-receive"
              className="font-hand text-2xl sm:text-4xl font-bold text-[var(--text-primary)] tabular-nums leading-tight mt-1 break-words"
            >
              {formatMoney(totals.receiveRemaining, currency)}
            </p>
            <p className="text-xs text-[var(--text-muted)] mt-1 tabular-nums">
              {totals.receiveOpenCount}{" "}
              {totals.receiveOpenCount === 1 ? "open entry" : "open entries"}
            </p>
          </WashiCard>

          <WashiCard tapeColor="purple" tapeTilt="center">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--text-muted)]">
              <ArrowUpRight className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>I have to give</span>
            </div>
            <p
              data-testid="summary-give"
              className="font-hand text-2xl sm:text-4xl font-bold text-[var(--text-primary)] tabular-nums leading-tight mt-1 break-words"
            >
              {formatMoney(totals.giveRemaining, currency)}
            </p>
            <p className="text-xs text-[var(--text-muted)] mt-1 tabular-nums">
              {totals.giveOpenCount}{" "}
              {totals.giveOpenCount === 1 ? "open entry" : "open entries"}
            </p>
          </WashiCard>

          <WashiCard tapeColor="pink" tapeTilt="right" className="col-span-2 sm:col-span-1">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--text-muted)]">
              <Scale className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Net</span>
            </div>
            <p
              data-testid="summary-net"
              className="font-hand text-2xl sm:text-3xl font-bold text-[var(--text-primary)] tabular-nums leading-tight mt-1 break-words"
            >
              {netHeadline}
            </p>
            <p className="text-xs text-[var(--text-muted)] mt-1">
              remaining balance only
            </p>
          </WashiCard>
        </section>

        {/* View tabs */}
        <div
          role="tablist"
          aria-label="Money views"
          className="flex flex-wrap sm:grid sm:grid-cols-3 gap-2"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "receive"}
            onClick={() => handleSelectTab("receive")}
            style={
              activeTab === "receive"
                ? { backgroundColor: "#cbb2ff", color: "#0d0a14", borderColor: "#cbb2ff" }
                : undefined
            }
            className={`min-h-[44px] flex-1 min-w-[calc(50%-0.25rem)] sm:min-w-0 px-3 sm:px-4 py-2 rounded-md border text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 whitespace-nowrap ${
              activeTab === "receive"
                ? "shadow-sm"
                : "border-[var(--border-paper)] bg-[var(--bg-paper)] text-[var(--text-primary)] hover:bg-[var(--bg-paper-alt)]"
            }`}
          >
            <ArrowDownLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>They owe me</span>
            <span className="text-xs opacity-80 tabular-nums shrink-0">
              ({totals.receiveOpenCount})
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "give"}
            onClick={() => handleSelectTab("give")}
            style={
              activeTab === "give"
                ? { backgroundColor: "#7b3fe4", color: "#fff7fc", borderColor: "#7b3fe4" }
                : undefined
            }
            className={`min-h-[44px] flex-1 min-w-[calc(50%-0.25rem)] sm:min-w-0 px-3 sm:px-4 py-2 rounded-md border text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 whitespace-nowrap ${
              activeTab === "give"
                ? "shadow-sm"
                : "border-[var(--border-paper)] bg-[var(--bg-paper)] text-[var(--text-primary)] hover:bg-[var(--bg-paper-alt)]"
            }`}
          >
            <ArrowUpRight className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>I owe them</span>
            <span className="text-xs opacity-80 tabular-nums shrink-0">
              ({totals.giveOpenCount})
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "people"}
            onClick={() => handleSelectTab("people")}
            style={
              activeTab === "people"
                ? { backgroundColor: "#ff4fa3", color: "#0d0a14", borderColor: "#ff4fa3" }
                : undefined
            }
            className={`min-h-[44px] flex-1 min-w-[calc(50%-0.25rem)] sm:min-w-0 px-3 sm:px-4 py-2 rounded-md border text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 whitespace-nowrap ${
              activeTab === "people"
                ? "shadow-sm"
                : "border-[var(--border-paper)] bg-[var(--bg-paper)] text-[var(--text-primary)] hover:bg-[var(--bg-paper-alt)]"
            }`}
          >
            <Users className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>People</span>
            <span className="text-xs opacity-80 tabular-nums shrink-0">
              ({peopleSummaries.length})
            </span>
          </button>
        </div>

        {/* Search, filter & sort controls */}
        {!(activeTab === "people" && selectedPerson) && (
          <div className="paper-card rounded-xl p-3 flex flex-col lg:flex-row items-stretch lg:items-center gap-2.5">
            <div className="relative flex-1 min-w-0 flex items-center">
              <Search
                className="w-4 h-4 text-[var(--text-muted)] absolute left-3 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by name or note..."
                aria-label="Search by name or note"
                className="w-full min-h-[44px] pl-9 pr-10 py-2 text-sm rounded-md bg-[var(--input-bg)] border border-[var(--border-paper)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)]/60"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  aria-label="Clear search"
                  className="absolute right-0.5 min-h-[44px] min-w-[44px] flex items-center justify-center text-[var(--text-muted)]"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {activeTab !== "people" && (
              <div className="flex flex-wrap items-center gap-2">
                <div
                  role="group"
                  aria-label="Filter entries"
                  className="flex items-center rounded-md border border-[var(--border-paper)] bg-[var(--bg-paper-alt)] p-0.5"
                >
                  {(
                    [
                      { id: "pending", label: "Pending" },
                      { id: "settled", label: "Settled" },
                      { id: "all", label: "All" },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      aria-pressed={filter === opt.id}
                      onClick={() => setFilter(opt.id)}
                      style={
                        filter === opt.id
                          ? {
                              backgroundColor: "var(--accent-primary)",
                              color: "var(--accent-primary-ink)",
                            }
                          : undefined
                      }
                      className={`min-h-[44px] px-3 py-1 rounded text-xs font-bold ${
                        filter === opt.id
                          ? ""
                          : "text-[var(--text-primary)] hover:bg-[var(--bg-paper)]"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as MoneySort)}
                  aria-label="Sort entries"
                  className="min-h-[44px] px-3 py-2 text-xs font-bold rounded-md bg-[var(--input-bg)] border border-[var(--border-paper)] text-[var(--text-primary)]"
                >
                  <option value="newest">Sort: newest</option>
                  <option value="due">Sort: due date</option>
                  <option value="amount">Sort: amount</option>
                </select>
              </div>
            )}
          </div>
        )}

        {/* Active list view: They owe me / I owe them */}
        {activeTab !== "people" && (
          <div role="tabpanel" aria-label={activeTab === "receive" ? "They owe me" : "I owe them"} className="space-y-3">
            {filter === "pending" && settledInTabCount > 0 && (
              <div className="flex items-center justify-between gap-2 text-xs text-[var(--text-muted)] px-1">
                <span>
                  {settledInTabCount} settled{" "}
                  {settledInTabCount === 1 ? "entry" : "entries"} hidden
                </span>
                <button
                  type="button"
                  onClick={() => setFilter("all")}
                  className="min-h-[44px] px-3 rounded-md border border-[var(--border-paper)] bg-[var(--bg-paper)] text-[var(--text-primary)] font-bold hover:bg-[var(--bg-paper-alt)]"
                >
                  Show {settledInTabCount} settled
                </button>
              </div>
            )}

            {visibleListEntries.length === 0 ? (
              <WashiCard
                tapeColor={activeTab === "receive" ? "lavender" : "purple"}
                tapeTilt="center"
              >
                <div className="py-6 text-center space-y-2">
                  <p className="font-hand text-2xl font-bold text-[var(--text-primary)]">
                    {totalInTabCount === 0
                      ? activeTab === "receive"
                        ? "nobody owes you right now"
                        : "you don't owe anyone right now"
                      : normalizedSearch
                        ? "no entries match your search"
                        : filter === "pending"
                          ? "all pending entries here are settled"
                          : "no settled entries yet"}
                  </p>
                  <p className="text-xs text-[var(--text-muted)]">
                    {totalInTabCount === 0
                      ? 'tap "Add entry" to log money you lent or borrowed.'
                      : normalizedSearch
                        ? "try a different name or note."
                        : filter === "pending" && settledInTabCount > 0
                          ? `switch to Settled or All to view ${settledInTabCount} closed ${settledInTabCount === 1 ? "entry" : "entries"}.`
                          : "settled entries will show up here once marked paid."}
                  </p>
                </div>
              </WashiCard>
            ) : (
              <>
                {visibleListEntries.map((entry) => (
                  <MoneyEntryRow
                    key={entry.id}
                    entry={entry}
                    currency={currency}
                    currencySymbol={currencyCfg.symbol}
                    todayKey={todayKey}
                    onRecordPayment={handleRecordPayment}
                    onMarkSettled={handleMarkSettled}
                    onDeletePayment={handleDeletePayment}
                    onEdit={handleOpenEdit}
                    onDelete={handleDeleteEntry}
                  />
                ))}
                {hiddenBySliceCount > 0 && (
                  <div className="text-center pt-1">
                    <button
                      type="button"
                      onClick={() => setVisibleCount((c) => c + PAGE_SIZE)}
                      className="min-h-[44px] px-5 py-2 rounded-md border border-[var(--border-paper)] bg-[var(--bg-paper)] text-xs font-bold hover:bg-[var(--bg-paper-alt)]"
                    >
                      Show more ({hiddenBySliceCount} remaining)
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* People view */}
        {activeTab === "people" && (
          <div role="tabpanel" aria-label="People" className="space-y-3">
            {selectedPerson ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedPersonKey(null)}
                    className="min-h-[44px] px-3.5 py-2 rounded-md border border-[var(--border-paper)] bg-[var(--bg-paper)] text-xs font-bold flex items-center gap-1.5 hover:bg-[var(--bg-paper-alt)]"
                  >
                    <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                    <span>Back to people</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleOpenAdd(selectedPerson.name)}
                    style={{
                      backgroundColor: "var(--accent-primary)",
                      color: "var(--accent-primary-ink)",
                    }}
                    className="min-h-[44px] px-3.5 py-2 rounded-md text-xs font-bold flex items-center gap-1.5"
                  >
                    <Plus className="w-4 h-4" aria-hidden="true" />
                    <span>Add for {selectedPerson.name}</span>
                  </button>
                </div>

                <WashiCard tapeColor="pink" tapeTilt="left">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <h2 className="font-hand text-3xl font-bold leading-tight">
                        {selectedPerson.name}
                      </h2>
                      <p className="text-sm font-bold text-[var(--text-primary)] mt-1 tabular-nums">
                        {formatPersonNetLine(selectedPerson, currency)}
                      </p>
                    </div>
                    <div className="text-xs text-[var(--text-muted)] space-y-0.5 sm:text-right tabular-nums">
                      <p>
                        owes you:{" "}
                        <strong className="text-[var(--text-primary)]">
                          {formatMoney(selectedPerson.receiveRemaining, currency)}
                        </strong>
                      </p>
                      <p>
                        you owe:{" "}
                        <strong className="text-[var(--text-primary)]">
                          {formatMoney(selectedPerson.giveRemaining, currency)}
                        </strong>
                      </p>
                      <p>
                        {selectedPerson.openCount} open · {selectedPerson.totalCount}{" "}
                        total
                      </p>
                    </div>
                  </div>
                </WashiCard>

                <div className="space-y-3">
                  {selectedPerson.entries.map((entry) => (
                    <MoneyEntryRow
                      key={entry.id}
                      entry={entry}
                      currency={currency}
                      currencySymbol={currencyCfg.symbol}
                      todayKey={todayKey}
                      showDirection
                      onRecordPayment={handleRecordPayment}
                      onMarkSettled={handleMarkSettled}
                      onDeletePayment={handleDeletePayment}
                      onEdit={handleOpenEdit}
                      onDelete={handleDeleteEntry}
                    />
                  ))}
                </div>
              </>
            ) : filteredPeople.length === 0 ? (
              <WashiCard tapeColor="pink" tapeTilt="center">
                <div className="py-6 text-center space-y-2">
                  <p className="font-hand text-2xl font-bold text-[var(--text-primary)]">
                    {peopleSummaries.length === 0
                      ? "no people added yet"
                      : "no people match your search"}
                  </p>
                  <p className="text-xs text-[var(--text-muted)]">
                    {peopleSummaries.length === 0
                      ? "entries are grouped automatically by person here."
                      : "try clearing your search term."}
                  </p>
                </div>
              </WashiCard>
            ) : (
              <div className="space-y-2.5">
                {filteredPeople.map((person) => (
                  <button
                    key={person.key}
                    type="button"
                    data-testid="person-row"
                    onClick={() => setSelectedPersonKey(person.key)}
                    className={`list-row-opt paper-card w-full text-left rounded-xl p-4 min-h-[64px] flex items-center justify-between gap-3 hover:bg-[var(--bg-paper-alt)] ${
                      person.hasOverdue ? "overdue-card" : ""
                    }`}
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-hand text-2xl font-bold leading-tight text-[var(--text-primary)]">
                          {person.name}
                        </span>
                        {person.hasOverdue && <StatusBadge status="overdue" />}
                      </div>
                      <p className="text-sm font-bold text-[var(--text-primary)] tabular-nums">
                        {formatPersonNetLine(person, currency)}
                      </p>
                      <p className="text-xs text-[var(--text-muted)] tabular-nums">
                        {person.openCount} open · {person.totalCount}{" "}
                        {person.totalCount === 1 ? "entry" : "entries"}
                      </p>
                    </div>
                    <ChevronRight
                      className="w-5 h-5 text-[var(--text-muted)] shrink-0"
                      aria-hidden="true"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        <MoneyEntryModal
          open={modalOpen}
          currency={currency}
          existingPeople={existingPeople}
          initialEntry={editingEntry}
          defaultDirection={modalDefaultDirection}
          defaultPerson={modalDefaultPerson}
          todayKey={todayKey}
          onClose={handleCloseModal}
          onSave={handleSaveEntry}
        />
      </div>
    );
  }
);
