import { describe, expect, it } from "vitest";
import { calculateDueDate, classifyOrderRisk } from "@/domain/sla";

describe("SLA due date calculations", () => {
  it("applies exact working-day targets for all three services", () => {
    // Starting Monday 2027-01-04
    expect(calculateDueDate("2027-01-04", "FINGERPRINT")).toBe("2027-01-07"); // +3 wd
    expect(calculateDueDate("2027-01-04", "APOSTILLE")).toBe("2027-01-13"); // +7 wd
    expect(calculateDueDate("2027-01-04", "POLICE_CERT")).toBe("2027-01-18"); // +10 wd
  });

  it("handles weekend receipts consistently across all targets", () => {
    // Sat 2027-01-02 and Sun 2027-01-03 both have Day 1 = Mon 2027-01-04
    expect(calculateDueDate("2027-01-02", "POLICE_CERT")).toBe("2027-01-15");
    expect(calculateDueDate("2027-01-03", "POLICE_CERT")).toBe("2027-01-15");
    expect(calculateDueDate("2027-01-02", "FINGERPRINT")).toBe("2027-01-06");
  });

  it("does not mutate receivedOn Date input", () => {
    const received = new Date("2027-01-07T00:00:00.000Z");
    const originalTime = received.getTime();
    expect(calculateDueDate(received, "FINGERPRINT")).toBe("2027-01-12");
    expect(received.getTime()).toBe(originalTime);
  });
});

describe("SLA risk classifications", () => {
  // Using FINGERPRINT (3 working days) relative to Monday 2027-01-11
  it("classifies due yesterday (previous working day) as LATE", () => {
    // Rec Tue 2027-01-05 -> due Fri 2027-01-08
    expect(
      classifyOrderRisk(
        { receivedOn: "2027-01-05", service: "FINGERPRINT", stage: "DOCS_CHECKED" },
        "2027-01-11"
      )
    ).toBe("LATE");
  });

  it("classifies due today, +1 working day, and +2 working days as AT_RISK", () => {
    // Due Mon 2027-01-11 (rec Wed 2027-01-06)
    expect(
      classifyOrderRisk(
        { receivedOn: "2027-01-06", service: "FINGERPRINT", stage: "RECEIVED" },
        "2027-01-11"
      )
    ).toBe("AT_RISK");

    // Due Tue 2027-01-12 (rec Thu 2027-01-07)
    expect(
      classifyOrderRisk(
        { receivedOn: "2027-01-07", service: "FINGERPRINT", stage: "RECEIVED" },
        "2027-01-11"
      )
    ).toBe("AT_RISK");

    // Due Wed 2027-01-13 (rec Fri 2027-01-08)
    expect(
      classifyOrderRisk(
        { receivedOn: "2027-01-08", service: "FINGERPRINT", stage: "RECEIVED" },
        "2027-01-11"
      )
    ).toBe("AT_RISK");
  });

  it("classifies due beyond the 2-working-day window as ON_TRACK", () => {
    // Due Thu 2027-01-14 (rec Mon 2027-01-11 -> 1:Tue 12, 2:Wed 13, 3:Thu 14)
    expect(
      classifyOrderRisk(
        { receivedOn: "2027-01-11", service: "FINGERPRINT", stage: "RECEIVED" },
        "2027-01-11"
      )
    ).toBe("ON_TRACK");
  });

  it("extends the at-risk window accurately across a weekend", () => {
    // Reference Friday 2027-01-08: +2 working days is Tuesday 2027-01-12.
    // Due Tue 2027-01-12 (rec Thu 2027-01-07) -> AT_RISK
    expect(
      classifyOrderRisk(
        { receivedOn: "2027-01-07", service: "FINGERPRINT", stage: "RECEIVED" },
        "2027-01-08"
      )
    ).toBe("AT_RISK");

    // Due Wed 2027-01-13 (rec Fri 2027-01-08) -> ON_TRACK
    expect(
      classifyOrderRisk(
        { receivedOn: "2027-01-08", service: "FINGERPRINT", stage: "RECEIVED" },
        "2027-01-08"
      )
    ).toBe("ON_TRACK");
  });

  it("always classifies DELIVERED orders as DELIVERED even when past due", () => {
    expect(
      classifyOrderRisk(
        { receivedOn: "2026-12-21", service: "APOSTILLE", stage: "DELIVERED" },
        "2027-01-11"
      )
    ).toBe("DELIVERED");
  });

  it("does not pause SLA for ON_HOLD orders", () => {
    // Rec Wed 2026-12-23 POLICE_CERT -> due Wed 2027-01-06 (< 2027-01-11)
    expect(
      classifyOrderRisk(
        { receivedOn: "2026-12-23", service: "POLICE_CERT", stage: "ON_HOLD" },
        "2027-01-11"
      )
    ).toBe("LATE");
  });

  it("ignores neededBy when computing SLA due date and risk status", () => {
    const orderWithEarlyNeededBy = {
      receivedOn: "2027-01-08",
      service: "POLICE_CERT" as const,
      stage: "RECEIVED" as const,
      neededBy: "2027-01-11",
    };

    expect(calculateDueDate(orderWithEarlyNeededBy.receivedOn, orderWithEarlyNeededBy.service)).toBe(
      "2027-01-22"
    );
    expect(classifyOrderRisk(orderWithEarlyNeededBy, "2027-01-11")).toBe("ON_TRACK");
  });
});
