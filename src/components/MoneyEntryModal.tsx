import React, { useEffect, useMemo, useRef, useState } from "react";
import { ArrowDownLeft, ArrowUpRight, X } from "lucide-react";
import { CurrencyCode, MoneyDirection, MoneyEntry } from "../types";
import { isValidDateKey } from "../utils/dates";
import {
  cleanPersonName,
  formatMoney,
  getCurrencyConfig,
  getPaidMinor,
  minorToInputString,
  normalizePersonKey,
  parseAmountToMinor,
} from "../utils/money";

export interface MoneyEntryDraft {
  direction: MoneyDirection;
  person: string;
  amountMinor: number;
  note: string;
  date: string;
  dueDate?: string;
}

interface MoneyEntryModalProps {
  open: boolean;
  currency: CurrencyCode;
  existingPeople: string[];
  initialEntry: MoneyEntry | null;
  defaultDirection: MoneyDirection;
  defaultPerson?: string;
  todayKey: string;
  onClose: () => void;
  onSave: (draft: MoneyEntryDraft, editingId?: string) => void;
}

const MAX_SUGGESTIONS = 6;

export const MoneyEntryModal: React.FC<MoneyEntryModalProps> = React.memo(
  ({
    open,
    currency,
    existingPeople,
    initialEntry,
    defaultDirection,
    defaultPerson = "",
    todayKey,
    onClose,
    onSave,
  }) => {
    const [direction, setDirection] = useState<MoneyDirection>(defaultDirection);
    const [person, setPerson] = useState(defaultPerson);
    const [amount, setAmount] = useState("");
    const [note, setNote] = useState("");
    const [date, setDate] = useState(todayKey);
    const [dueDate, setDueDate] = useState("");
    const [error, setError] = useState<string | null>(null);
    const [errorField, setErrorField] = useState<
      "person" | "amount" | "date" | "dueDate" | null
    >(null);
    const [personFocused, setPersonFocused] = useState(false);

    const personInputRef = useRef<HTMLInputElement | null>(null);
    const currencyCfg = useMemo(() => getCurrencyConfig(currency), [currency]);
    const paidMinor = initialEntry ? getPaidMinor(initialEntry) : 0;

    useEffect(() => {
      if (!open) return;
      if (initialEntry) {
        setDirection(initialEntry.direction);
        setPerson(initialEntry.person);
        setAmount(minorToInputString(initialEntry.amountMinor));
        setNote(initialEntry.note);
        setDate(initialEntry.date);
        setDueDate(initialEntry.dueDate ?? "");
      } else {
        setDirection(defaultDirection);
        setPerson(defaultPerson);
        setAmount("");
        setNote("");
        setDate(todayKey);
        setDueDate("");
      }
      setError(null);
      setErrorField(null);
      setPersonFocused(false);
    }, [open, initialEntry, defaultDirection, defaultPerson, todayKey]);

    useEffect(() => {
      if (!open) return;
      const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key === "Escape") {
          onClose();
        }
      };
      window.addEventListener("keydown", handleKeyDown);
      return () => window.removeEventListener("keydown", handleKeyDown);
    }, [open, onClose]);

    const canonicalByKey = useMemo(() => {
      const map = new Map<string, string>();
      for (const name of existingPeople) {
        const key = normalizePersonKey(name);
        if (key && !map.has(key)) {
          map.set(key, name);
        }
      }
      return map;
    }, [existingPeople]);

    const suggestions = useMemo(() => {
      if (existingPeople.length === 0) return [];
      const q = normalizePersonKey(person);
      if (!q) return personFocused ? existingPeople.slice(0, MAX_SUGGESTIONS) : [];
      if (canonicalByKey.has(q) && cleanPersonName(person) === canonicalByKey.get(q)) {
        return [];
      }
      const matches: string[] = [];
      for (const name of existingPeople) {
        if (normalizePersonKey(name).includes(q)) {
          matches.push(name);
          if (matches.length >= MAX_SUGGESTIONS) break;
        }
      }
      return matches;
    }, [existingPeople, person, personFocused, canonicalByKey]);

    if (!open) return null;

    const handleSubmit = (e: React.FormEvent) => {
      e.preventDefault();
      const cleanedPerson = cleanPersonName(person);
      if (!cleanedPerson) {
        setError("Please enter the person's name.");
        setErrorField("person");
        personInputRef.current?.focus();
        return;
      }

      const parsed = parseAmountToMinor(amount, currency);
      if (parsed.ok === false) {
        setError(parsed.error);
        setErrorField("amount");
        return;
      }

      if (initialEntry && paidMinor > 0 && parsed.minor < paidMinor) {
        setError(
          `Amount cannot be less than already paid (${formatMoney(paidMinor, currency)}).`
        );
        setErrorField("amount");
        return;
      }

      if (!isValidDateKey(date)) {
        setError("Please choose a valid date.");
        setErrorField("date");
        return;
      }

      const trimmedDue = dueDate.trim();
      if (trimmedDue && !isValidDateKey(trimmedDue)) {
        setError("Please choose a valid due date or leave it blank.");
        setErrorField("dueDate");
        return;
      }

      const key = normalizePersonKey(cleanedPerson);
      const canonicalPerson = canonicalByKey.get(key) ?? cleanedPerson.slice(0, 80);

      setError(null);
      setErrorField(null);
      onSave(
        {
          direction,
          person: canonicalPerson,
          amountMinor: parsed.minor,
          note: note.trim().slice(0, 300),
          date,
          dueDate: trimmedDue || undefined,
        },
        initialEntry?.id
      );
      onClose();
    };

    const isEditing = Boolean(initialEntry);

    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label={isEditing ? "Edit money entry" : "Add money entry"}
        className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 p-0 sm:p-4"
        onClick={onClose}
      >
        <div
          onClick={(e) => e.stopPropagation()}
          style={{
            paddingBottom: "max(1rem, env(safe-area-inset-bottom))",
          }}
          className="paper-card w-full sm:max-w-lg max-h-[90dvh] overflow-y-auto rounded-t-2xl sm:rounded-2xl p-4 sm:p-6 space-y-4"
        >
          <div className="flex items-center justify-between gap-3 border-b border-[var(--border-paper)] pb-3">
            <h2 className="font-hand text-3xl font-bold leading-none">
              {isEditing ? "edit entry" : "add money entry"}
            </h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close money form"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-md border border-[var(--border-paper)] bg-[var(--bg-paper-alt)]"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            {/* Direction toggle */}
            <fieldset className="space-y-1.5">
              <legend className="text-xs font-bold text-[var(--text-muted)]">
                direction
              </legend>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  aria-pressed={direction === "receive"}
                  onClick={() => setDirection("receive")}
                  style={
                    direction === "receive"
                      ? { backgroundColor: "#cbb2ff", color: "#0d0a14", borderColor: "#cbb2ff" }
                      : undefined
                  }
                  className={`min-h-[44px] px-3 py-2 rounded-md border text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 ${
                    direction === "receive"
                      ? "shadow-sm"
                      : "border-[var(--border-paper)] bg-[var(--bg-paper-alt)] text-[var(--text-primary)]"
                  }`}
                >
                  <ArrowDownLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>They owe me</span>
                </button>
                <button
                  type="button"
                  aria-pressed={direction === "give"}
                  onClick={() => setDirection("give")}
                  style={
                    direction === "give"
                      ? { backgroundColor: "#7b3fe4", color: "#fff7fc", borderColor: "#7b3fe4" }
                      : undefined
                  }
                  className={`min-h-[44px] px-3 py-2 rounded-md border text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 ${
                    direction === "give"
                      ? "shadow-sm"
                      : "border-[var(--border-paper)] bg-[var(--bg-paper-alt)] text-[var(--text-primary)]"
                  }`}
                >
                  <ArrowUpRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>I owe them</span>
                </button>
              </div>
            </fieldset>

            {/* Person */}
            <div className="space-y-1.5">
              <label
                htmlFor="money-person"
                className="block text-xs font-bold text-[var(--text-muted)]"
              >
                person&apos;s name
              </label>
              <input
                ref={personInputRef}
                id="money-person"
                type="text"
                list="money-people-suggestions"
                autoComplete="off"
                maxLength={80}
                value={person}
                onChange={(e) => {
                  setPerson(e.target.value);
                  if (errorField === "person") {
                    setError(null);
                    setErrorField(null);
                  }
                }}
                onFocus={() => setPersonFocused(true)}
                onBlur={() => {
                  window.setTimeout(() => setPersonFocused(false), 120);
                }}
                aria-invalid={errorField === "person"}
                placeholder="e.g. Rahul"
                className="w-full min-h-[44px] px-3 py-2 text-sm rounded-md bg-[var(--input-bg)] border border-[var(--border-paper)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)]/55"
              />
              {existingPeople.length > 0 && (
                <datalist id="money-people-suggestions">
                  {existingPeople.map((name) => (
                    <option key={name} value={name} />
                  ))}
                </datalist>
              )}
              {suggestions.length > 0 && (
                <div
                  role="group"
                  aria-label="Suggested people"
                  className="flex flex-wrap gap-1.5 pt-0.5"
                >
                  {suggestions.map((name) => (
                    <button
                      key={name}
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        setPerson(name);
                        setPersonFocused(false);
                        if (errorField === "person") {
                          setError(null);
                          setErrorField(null);
                        }
                      }}
                      onClick={() => {
                        setPerson(name);
                        setPersonFocused(false);
                      }}
                      className="min-h-[44px] px-3 py-1 rounded-md border border-[var(--border-paper)] bg-[var(--bg-paper-alt)] text-xs font-bold hover:opacity-90"
                    >
                      {name}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Amount */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="money-amount"
                  className="block text-xs font-bold text-[var(--text-muted)]"
                >
                  amount ({currencyCfg.code})
                </label>
                {isEditing && paidMinor > 0 && (
                  <span className="text-xs text-[var(--text-muted)] tabular-nums">
                    already paid: {formatMoney(paidMinor, currency)}
                  </span>
                )}
              </div>
              <div className="relative flex items-center">
                <span
                  aria-hidden="true"
                  className="absolute left-3 text-sm font-bold text-[var(--text-muted)] pointer-events-none select-none"
                >
                  {currencyCfg.symbol.trim()}
                </span>
                <input
                  id="money-amount"
                  type="text"
                  inputMode="decimal"
                  autoComplete="off"
                  value={amount}
                  onChange={(e) => {
                    setAmount(e.target.value);
                    if (errorField === "amount") {
                      setError(null);
                      setErrorField(null);
                    }
                  }}
                  aria-invalid={errorField === "amount"}
                  placeholder="0"
                  className={`w-full min-h-[44px] ${
                    currencyCfg.symbol.trim().length > 2 ? "pl-14" : "pl-9"
                  } pr-3 py-2 text-sm tabular-nums rounded-md bg-[var(--input-bg)] border border-[var(--border-paper)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)]/55`}
                />
              </div>
            </div>

            {/* Note */}
            <div className="space-y-1.5">
              <label
                htmlFor="money-note"
                className="block text-xs font-bold text-[var(--text-muted)]"
              >
                reason or note (optional)
              </label>
              <input
                id="money-note"
                type="text"
                maxLength={300}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="e.g. dinner split, cab fare, concert ticket"
                className="w-full min-h-[44px] px-3 py-2 text-sm rounded-md bg-[var(--input-bg)] border border-[var(--border-paper)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)]/55"
              />
            </div>

            {/* Dates */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label
                  htmlFor="money-date"
                  className="block text-xs font-bold text-[var(--text-muted)]"
                >
                  {direction === "receive" ? "date given" : "date borrowed"}
                </label>
                <input
                  id="money-date"
                  type="date"
                  value={date}
                  onChange={(e) => {
                    setDate(e.target.value);
                    if (errorField === "date") {
                      setError(null);
                      setErrorField(null);
                    }
                  }}
                  aria-invalid={errorField === "date"}
                  className="w-full min-h-[44px] px-3 py-2 text-sm rounded-md bg-[var(--input-bg)] border border-[var(--border-paper)] text-[var(--text-primary)]"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="money-due-date"
                  className="block text-xs font-bold text-[var(--text-muted)]"
                >
                  due date (optional)
                </label>
                <div className="flex items-center gap-1.5">
                  <input
                    id="money-due-date"
                    type="date"
                    value={dueDate}
                    onChange={(e) => {
                      setDueDate(e.target.value);
                      if (errorField === "dueDate") {
                        setError(null);
                        setErrorField(null);
                      }
                    }}
                    aria-invalid={errorField === "dueDate"}
                    className="flex-1 min-w-0 min-h-[44px] px-3 py-2 text-sm rounded-md bg-[var(--input-bg)] border border-[var(--border-paper)] text-[var(--text-primary)]"
                  />
                  {dueDate && (
                    <button
                      type="button"
                      onClick={() => setDueDate("")}
                      aria-label="Clear due date"
                      className="min-h-[44px] px-2.5 rounded-md border border-[var(--border-paper)] bg-[var(--bg-paper-alt)] text-xs font-bold shrink-0"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>
            </div>

            {error && (
              <p
                role="alert"
                className="text-xs p-2.5 rounded-md border border-[#ff4fa3] bg-[#ff4fa3]/15 text-[var(--text-primary)] font-bold"
              >
                {error}
              </p>
            )}

            <div className="flex flex-wrap justify-end gap-2 pt-2 border-t border-[var(--border-paper)]">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] px-4 py-2 rounded-md border border-[var(--border-paper)] bg-[var(--bg-paper-alt)] text-sm font-bold"
              >
                Cancel
              </button>
              <button
                type="submit"
                style={{
                  backgroundColor: "var(--accent-primary)",
                  color: "var(--accent-primary-ink)",
                }}
                className="min-h-[44px] px-5 py-2 rounded-md text-sm font-bold hover:opacity-90"
              >
                {isEditing ? "Save changes" : "Add entry"}
              </button>
            </div>
          </form>
        </div>
      </div>
    );
  }
);
