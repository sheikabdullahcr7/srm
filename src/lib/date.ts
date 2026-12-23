/**
 * Date helpers shared by the forms and tables.
 *
 * Two bugs kept showing up with the obvious one-liners:
 *
 * 1. `new Date().toISOString().split("T")[0]` returns the **UTC** date. IST is
 *    UTC+5:30, so between midnight and 05:30 local time it yields *yesterday* —
 *    an early-morning bill or order would be dated a day early.
 * 2. `new Date("2026-09-05")` is parsed as UTC midnight, which renders as the
 *    previous day in any negative-offset timezone. Date-only strings are meant
 *    as a calendar day, so they are parsed as local time here.
 */

/** Today as `YYYY-MM-DD` in the device's own timezone. */
export function todayISO(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Parse a stored date value into a Date, or null when it is empty/unusable.
 * `YYYY-MM-DD` is treated as that calendar day in local time.
 */
export function parseDate(value?: string | null): Date | null {
  if (!value) return null;
  const trimmed = String(value).trim();
  if (!trimmed) return null;

  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (dateOnly) {
    return new Date(Number(dateOnly[1]), Number(dateOnly[2]) - 1, Number(dateOnly[3]));
  }

  const parsed = new Date(trimmed);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

/** `05 Sep 2026`, or `fallback` (default "—") when the value is missing/invalid. */
export function formatDay(value?: string | null, fallback = "—"): string {
  const date = parseDate(value);
  if (!date) return fallback;
  return date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}
