import type { DateOnlyInput } from "@/domain/types";

const ISO_DATE_ONLY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * Formats a Date as a UTC YYYY-MM-DD calendar date string without mutating it.
 */
export function formatDateOnly(date: Date): string {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) {
    throw new RangeError("Expected a valid Date instance.");
  }

  const year = String(date.getUTCFullYear()).padStart(4, "0");
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Parses a strict YYYY-MM-DD string into a UTC midnight Date.
 * Rejects malformed strings and invalid calendar dates (e.g. 2027-02-29).
 */
export function parseDateOnly(value: string): Date {
  const match = ISO_DATE_ONLY_PATTERN.exec(value);
  if (!match) {
    throw new RangeError(`Invalid date-only value "${value}". Expected YYYY-MM-DD.`);
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const parsed = new Date(Date.UTC(year, month - 1, day));

  if (Number.isNaN(parsed.getTime()) || formatDateOnly(parsed) !== value) {
    throw new RangeError(`Invalid calendar date "${value}".`);
  }

  return parsed;
}

export function isValidDateOnly(value: string): boolean {
  try {
    parseDateOnly(value);
    return true;
  } catch {
    return false;
  }
}

/**
 * Normalizes a string or Date into a validated UTC YYYY-MM-DD string
 * without mutating any supplied Date object.
 */
export function normalizeDateOnly(input: DateOnlyInput): string {
  if (typeof input === "string") {
    return formatDateOnly(parseDateOnly(input));
  }

  return formatDateOnly(input);
}

function toUtcMidnightCopy(input: DateOnlyInput): Date {
  return parseDateOnly(normalizeDateOnly(input));
}

/**
 * Returns true for Monday through Friday (UTC calendar day). Public holidays are ignored.
 */
export function isWorkingDay(input: DateOnlyInput): boolean {
  const dayOfWeek = toUtcMidnightCopy(input).getUTCDay();
  return dayOfWeek !== 0 && dayOfWeek !== 6;
}

/**
 * Adds working days (Monday–Friday, ignoring public holidays) to a calendar date.
 * - count === 0 returns the same calendar date.
 * - Day 1 is the first working day strictly after the supplied date.
 * - Never mutates input Date objects.
 */
export function addWorkingDays(input: DateOnlyInput, count: number): string {
  if (!Number.isInteger(count) || count < 0) {
    throw new RangeError(`Invalid working-day count "${count}". Expected a non-negative integer.`);
  }

  const cursor = toUtcMidnightCopy(input);
  if (count === 0) {
    return formatDateOnly(cursor);
  }

  let added = 0;
  while (added < count) {
    cursor.setUTCDate(cursor.getUTCDate() + 1);
    const dayOfWeek = cursor.getUTCDay();
    if (dayOfWeek !== 0 && dayOfWeek !== 6) {
      added += 1;
    }
  }

  return formatDateOnly(cursor);
}
