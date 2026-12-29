import { describe, expect, it } from "vitest";
import {
  buildOrdersQueryString,
  formatAuditTimestamp,
  formatDisplayDate,
  readApiErrorMessage,
} from "@/lib/labels";

describe("UI formatting and query helpers", () => {
  it("formats YYYY-MM-DD dates in UTC without timezone shifting", () => {
    expect(formatDisplayDate("2027-01-11")).toBe("11 Jan 2027");
    expect(formatDisplayDate("2026-12-30")).toBe("30 Dec 2026");
    expect(formatDisplayDate("2027-01-01")).toBe("1 Jan 2027");
    expect(formatDisplayDate("invalid-date")).toBe("invalid-date");
  });

  it("formats audit timestamps explicitly in UTC", () => {
    expect(formatAuditTimestamp("2027-01-11T09:05:03.000Z")).toBe(
      "11 Jan 2027, 09:05:03 UTC"
    );
    expect(formatAuditTimestamp("not-a-timestamp")).toBe("not-a-timestamp");
  });

  it("builds /api/orders query strings with independent optional filters", () => {
    expect(buildOrdersQueryString("ALL", "ALL")).toBe("");
    expect(buildOrdersQueryString("ON_HOLD", "ALL")).toBe("?stage=ON_HOLD");
    expect(buildOrdersQueryString("ALL", "LATE")).toBe("?risk=LATE");
    expect(buildOrdersQueryString("ON_HOLD", "LATE")).toBe(
      "?stage=ON_HOLD&risk=LATE"
    );
  });

  it("extracts safe error messages from API error payloads with fallback", () => {
    expect(
      readApiErrorMessage(
        { error: { code: "VERSION_CONFLICT", message: "Order changed." } },
        "Fallback"
      )
    ).toBe("Order changed.");
    expect(readApiErrorMessage({ error: {} }, "Fallback")).toBe("Fallback");
    expect(readApiErrorMessage(null, "Fallback")).toBe("Fallback");
    expect(readApiErrorMessage("raw string", "Fallback")).toBe("Fallback");
  });
});
