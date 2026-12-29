import { describe, expect, it } from "vitest";
import {
  addWorkingDays,
  formatDateOnly,
  isValidDateOnly,
  isWorkingDay,
  parseDateOnly,
} from "@/domain/dates";

describe("date-only utilities", () => {
  it("parses and formats valid YYYY-MM-DD dates in UTC", () => {
    const parsed = parseDateOnly("2027-01-11");
    expect(parsed.toISOString()).toBe("2027-01-11T00:00:00.000Z");
    expect(formatDateOnly(parsed)).toBe("2027-01-11");
    expect(isValidDateOnly("2027-01-11")).toBe(true);
  });

  it("rejects malformed and non-existent calendar dates without rolling over", () => {
    const invalidInputs = [
      "2027-02-29", // non-leap year
      "2027-04-31",
      "2027-13-01",
      "2027-00-10",
      "2027-1-5",
      "11-01-2027",
      "2027-01-11T00:00:00Z",
      "",
      "not-a-date",
    ];

    for (const input of invalidInputs) {
      expect(() => parseDateOnly(input)).toThrow(RangeError);
      expect(isValidDateOnly(input)).toBe(false);
    }

    expect(() => formatDateOnly(new Date("invalid"))).toThrow(RangeError);
  });

  it("identifies Monday through Friday as working days", () => {
    expect(isWorkingDay("2027-01-08")).toBe(true); // Friday
    expect(isWorkingDay("2027-01-09")).toBe(false); // Saturday
    expect(isWorkingDay("2027-01-10")).toBe(false); // Sunday
    expect(isWorkingDay("2027-01-11")).toBe(true); // Monday
  });

  it("returns the same calendar date when adding zero working days", () => {
    expect(addWorkingDays("2027-01-11", 0)).toBe("2027-01-11");
    expect(addWorkingDays("2027-01-09", 0)).toBe("2027-01-09"); // Saturday preserved
    expect(addWorkingDays("2027-01-10", 0)).toBe("2027-01-10"); // Sunday preserved
  });

  it("counts Day 1 as the first working day strictly after receipt", () => {
    expect(addWorkingDays("2027-01-11", 1)).toBe("2027-01-12"); // Mon -> Tue
    expect(addWorkingDays("2027-01-08", 1)).toBe("2027-01-11"); // Fri -> Mon
    expect(addWorkingDays("2027-01-09", 1)).toBe("2027-01-11"); // Sat -> Mon
    expect(addWorkingDays("2027-01-10", 1)).toBe("2027-01-11"); // Sun -> Mon
  });

  it("handles month, year, and leap-year boundaries and ignores public holidays", () => {
    // Month boundary (Jan -> Feb 2027)
    expect(addWorkingDays("2027-01-29", 2)).toBe("2027-02-02"); // Fri -> Mon Feb 1, Tue Feb 2

    // Year boundary crossing New Year's Day (counted as normal Friday)
    expect(addWorkingDays("2026-12-30", 3)).toBe("2027-01-04"); // Thu 31, Fri 1, Mon 4

    // Leap year 2028 (Feb 29 is Tuesday)
    expect(addWorkingDays("2028-02-28", 1)).toBe("2028-02-29");
    expect(addWorkingDays("2028-02-28", 2)).toBe("2028-03-01");

    // Non-leap year 2027 (Feb 26 Fri -> Mar 1 Mon)
    expect(addWorkingDays("2027-02-26", 1)).toBe("2027-03-01");
  });

  it("rejects negative and non-integer working-day counts", () => {
    expect(() => addWorkingDays("2027-01-11", -1)).toThrow(RangeError);
    expect(() => addWorkingDays("2027-01-11", 1.5)).toThrow(RangeError);
    expect(() => addWorkingDays("2027-01-11", Number.NaN)).toThrow(RangeError);
    expect(() => addWorkingDays("2027-01-11", Number.POSITIVE_INFINITY)).toThrow(RangeError);
  });

  it("does not mutate input Date instances", () => {
    const input = new Date("2027-01-08T18:30:00.000Z");
    const originalTimestamp = input.getTime();

    expect(addWorkingDays(input, 3)).toBe("2027-01-13");
    expect(formatDateOnly(input)).toBe("2027-01-08");
    expect(isWorkingDay(input)).toBe(true);
    expect(input.getTime()).toBe(originalTimestamp);
  });

  it("uses UTC calendar day when given a Date near midnight in non-UTC zones", () => {
    // 2027-01-09T23:30:00Z is already 2027-01-10 in Asia/Kolkata (UTC+5:30).
    // UTC date is Saturday 2027-01-09, so +1 working day is Monday 2027-01-11.
    const lateUtcSaturday = new Date("2027-01-09T23:30:00.000Z");
    expect(formatDateOnly(lateUtcSaturday)).toBe("2027-01-09");
    expect(addWorkingDays(lateUtcSaturday, 1)).toBe("2027-01-11");

    // 2027-01-11T00:15:00Z is Monday in UTC (still Sunday evening in Americas).
    const earlyUtcMonday = new Date("2027-01-11T00:15:00.000Z");
    expect(formatDateOnly(earlyUtcMonday)).toBe("2027-01-11");
    expect(isWorkingDay(earlyUtcMonday)).toBe(true);
    expect(addWorkingDays(earlyUtcMonday, 1)).toBe("2027-01-12");
  });
});
