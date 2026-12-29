export const DEFAULT_REFERENCE_DATE = "2027-01-11";

const ISO_DATE_ONLY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function isValidIsoDateOnly(value: string): boolean {
  if (!ISO_DATE_ONLY_PATTERN.test(value)) {
    return false;
  }

  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

/**
 * Returns the configured simulated "today" date in YYYY-MM-DD format.
 * Defaults to 2027-01-11 (Monday) per the assignment specification.
 */
export function getReferenceDate(): string {
  const configured = process.env.REFERENCE_DATE?.trim();

  if (!configured) {
    return DEFAULT_REFERENCE_DATE;
  }

  if (!isValidIsoDateOnly(configured)) {
    throw new Error(
      `Invalid REFERENCE_DATE "${configured}". Expected a valid YYYY-MM-DD calendar date.`
    );
  }

  return configured;
}
