import { CurrencyCode, MoneyEntry } from "../types";

export const DEFAULT_CURRENCY: CurrencyCode = "INR";

/** Maximum single entry/payment amount: 100,000,000.00 (₹10,00,00,000) in minor units */
export const MAX_MONEY_WHOLE = 100_000_000;
export const MAX_MONEY_MINOR = MAX_MONEY_WHOLE * 100;

export interface CurrencyConfig {
  code: CurrencyCode;
  symbol: string;
  label: string;
  locale: string;
}

export const CURRENCY_OPTIONS: CurrencyConfig[] = [
  { code: "INR", symbol: "₹", label: "Indian Rupee (₹)", locale: "en-IN" },
  { code: "USD", symbol: "$", label: "US Dollar ($)", locale: "en-US" },
  { code: "EUR", symbol: "€", label: "Euro (€)", locale: "en-IE" },
  { code: "GBP", symbol: "£", label: "British Pound (£)", locale: "en-GB" },
  { code: "AED", symbol: "AED ", label: "UAE Dirham (AED)", locale: "en-AE" },
  { code: "SGD", symbol: "S$", label: "Singapore Dollar (S$)", locale: "en-SG" },
  { code: "CAD", symbol: "CA$", label: "Canadian Dollar (CA$)", locale: "en-CA" },
  { code: "AUD", symbol: "A$", label: "Australian Dollar (A$)", locale: "en-AU" },
];

export const VALID_CURRENCY_CODES = new Set<CurrencyCode>(
  CURRENCY_OPTIONS.map((c) => c.code)
);

const CURRENCY_MAP = new Map<CurrencyCode, CurrencyConfig>(
  CURRENCY_OPTIONS.map((c) => [c.code, c])
);

const INT_FORMATTERS = new Map<string, Intl.NumberFormat>();

function getIntFormatter(locale: string): Intl.NumberFormat {
  let fmt = INT_FORMATTERS.get(locale);
  if (!fmt) {
    fmt = new Intl.NumberFormat(locale, {
      useGrouping: true,
      maximumFractionDigits: 0,
    });
    INT_FORMATTERS.set(locale, fmt);
  }
  return fmt;
}

export function getCurrencyConfig(code?: CurrencyCode): CurrencyConfig {
  return CURRENCY_MAP.get(code ?? DEFAULT_CURRENCY) ?? CURRENCY_OPTIONS[0];
}

/**
 * Format integer minor units (e.g. paise / cents) using the currency's grouping
 * (Indian 1,00,000 grouping for INR). Shows two decimals only when non-zero.
 */
export function formatMoney(
  amountMinor: number,
  currency: CurrencyCode = DEFAULT_CURRENCY
): string {
  const cfg = getCurrencyConfig(currency);
  const safe = Number.isFinite(amountMinor) ? Math.trunc(amountMinor) : 0;
  const sign = safe < 0 ? "-" : "";
  const abs = Math.abs(safe);
  const whole = Math.floor(abs / 100);
  const frac = abs % 100;
  const wholeFormatted = getIntFormatter(cfg.locale).format(whole);
  if (frac === 0) {
    return `${sign}${cfg.symbol}${wholeFormatted}`;
  }
  return `${sign}${cfg.symbol}${wholeFormatted}.${String(frac).padStart(2, "0")}`;
}

/** Convert integer minor units to a plain editable input string (no commas/symbol). */
export function minorToInputString(amountMinor: number): string {
  const abs = Math.max(0, Math.trunc(amountMinor));
  const whole = Math.floor(abs / 100);
  const frac = abs % 100;
  return frac === 0 ? String(whole) : `${whole}.${String(frac).padStart(2, "0")}`;
}

/**
 * Parse a user-entered amount string into exact integer minor units without
 * floating-point multiplication (so 19.99 is always strictly 1999).
 */
export function parseAmountToMinor(
  raw: string,
  currency: CurrencyCode = DEFAULT_CURRENCY
): { ok: true; minor: number } | { ok: false; error: string } {
  const cleaned = raw.trim().replace(/,/g, "");
  if (!cleaned) {
    return { ok: false, error: "Please enter an amount." };
  }
  if (cleaned.startsWith("-")) {
    return { ok: false, error: "Amount must be greater than zero." };
  }
  if (!/^\d+(?:\.\d{1,2})?$/.test(cleaned)) {
    return {
      ok: false,
      error: "Enter a valid number with up to 2 decimal places.",
    };
  }
  const [wholeStr, fracStr = ""] = cleaned.split(".");
  const normalizedWhole = wholeStr.replace(/^0+(?=\d)/, "");
  if (normalizedWhole.length > 9) {
    return {
      ok: false,
      error: `Amount cannot exceed ${formatMoney(MAX_MONEY_MINOR, currency)}.`,
    };
  }
  const whole = Number(normalizedWhole);
  const frac = fracStr ? Number(fracStr.padEnd(2, "0")) : 0;
  if (!Number.isSafeInteger(whole) || !Number.isSafeInteger(frac)) {
    return { ok: false, error: "Enter a valid amount." };
  }
  const minor = whole * 100 + frac;
  if (minor <= 0) {
    return { ok: false, error: "Amount must be greater than zero." };
  }
  if (minor > MAX_MONEY_MINOR) {
    return {
      ok: false,
      error: `Amount cannot exceed ${formatMoney(MAX_MONEY_MINOR, currency)}.`,
    };
  }
  return { ok: true, minor };
}

export function cleanPersonName(name: string): string {
  return name.trim().replace(/\s+/g, " ");
}

export function normalizePersonKey(name: string): string {
  return cleanPersonName(name).toLowerCase();
}

export function getPaidMinor(entry: MoneyEntry): number {
  let sum = 0;
  for (const p of entry.payments) {
    sum += p.amountMinor;
  }
  return sum;
}

export function getRemainingMinor(entry: MoneyEntry): number {
  if (entry.settled) return 0;
  return Math.max(0, entry.amountMinor - getPaidMinor(entry));
}

export type MoneyStatus = "pending" | "partly paid" | "settled" | "overdue";

export function getMoneyStatus(entry: MoneyEntry, todayKey: string): MoneyStatus {
  const remaining = getRemainingMinor(entry);
  if (entry.settled || remaining === 0) return "settled";
  if (entry.dueDate && entry.dueDate < todayKey) return "overdue";
  if (getPaidMinor(entry) > 0) return "partly paid";
  return "pending";
}

export function isEntryOverdue(entry: MoneyEntry, todayKey: string): boolean {
  return getMoneyStatus(entry, todayKey) === "overdue";
}

export function computeMoneyTotals(entries: MoneyEntry[]): {
  receiveRemaining: number;
  giveRemaining: number;
  net: number;
  receiveOpenCount: number;
  giveOpenCount: number;
  totalReceived: number;
  totalPaid: number;
  settledCount: number;
} {
  let receiveRemaining = 0;
  let giveRemaining = 0;
  let receiveOpenCount = 0;
  let giveOpenCount = 0;
  let totalReceived = 0;
  let totalPaid = 0;
  let settledCount = 0;

  for (const entry of entries) {
    const paid = getPaidMinor(entry);
    const remaining = entry.settled ? 0 : Math.max(0, entry.amountMinor - paid);
    // Include legacy/manually-settled amounts even if no payment record exists
    const effectivePaid = entry.settled ? Math.max(paid, entry.amountMinor) : paid;

    if (entry.direction === "receive") {
      receiveRemaining += remaining;
      totalReceived += effectivePaid;
      if (remaining > 0) receiveOpenCount += 1;
    } else {
      giveRemaining += remaining;
      totalPaid += effectivePaid;
      if (remaining > 0) giveOpenCount += 1;
    }

    if (entry.settled || remaining === 0) {
      settledCount += 1;
    }
  }

  return {
    receiveRemaining,
    giveRemaining,
    net: receiveRemaining - giveRemaining,
    receiveOpenCount,
    giveOpenCount,
    totalReceived,
    totalPaid,
    settledCount,
  };
}
