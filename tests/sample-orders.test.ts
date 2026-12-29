import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { evaluateOrderSla } from "@/domain/sla";
import { applyOrderTransition } from "@/domain/transitions";
import type { DomainOrderState, RiskStatus } from "@/domain/types";

const REFERENCE_DATE = "2027-01-11";

const SAMPLE_ORDERS: readonly DomainOrderState[] = JSON.parse(
  readFileSync(path.resolve(process.cwd(), "data/orders.json"), "utf8")
) as DomainOrderState[];

const EXPECTED_DUE_DATES: Record<string, string> = {
  "PT-1001": "2027-01-07",
  "PT-1002": "2027-01-11",
  "PT-1003": "2027-01-12",
  "PT-1004": "2027-01-18",
  "PT-1005": "2026-12-30",
  "PT-1006": "2027-01-15",
  "PT-1007": "2027-01-13",
  "PT-1008": "2027-01-13",
  "PT-1009": "2027-01-06",
  "PT-1010": "2027-01-08",
  "PT-1011": "2027-01-22",
  "PT-1012": "2027-01-08",
};

const EXPECTED_RISKS: Record<string, RiskStatus> = {
  "PT-1001": "LATE",
  "PT-1002": "AT_RISK",
  "PT-1003": "AT_RISK",
  "PT-1004": "ON_TRACK",
  "PT-1005": "DELIVERED",
  "PT-1006": "ON_TRACK",
  "PT-1007": "AT_RISK",
  "PT-1008": "AT_RISK",
  "PT-1009": "LATE",
  "PT-1010": "LATE",
  "PT-1011": "ON_TRACK",
  "PT-1012": "LATE",
};

describe("sample orders acceptance tests (2027-01-11)", () => {
  it("computes exact expected due dates and risk classifications for all 12 orders", () => {
    expect(SAMPLE_ORDERS).toHaveLength(12);

    for (const order of SAMPLE_ORDERS) {
      const evaluation = evaluateOrderSla(order, REFERENCE_DATE);
      expect(evaluation.dueDate, `${order.reference} dueDate`).toBe(
        EXPECTED_DUE_DATES[order.reference]
      );
      expect(evaluation.riskStatus, `${order.reference} riskStatus`).toBe(
        EXPECTED_RISKS[order.reference]
      );
    }
  });

  it("matches exact aggregate counts", () => {
    const evaluations = SAMPLE_ORDERS.map((order) => ({
      order,
      ...evaluateOrderSla(order, REFERENCE_DATE),
    }));

    const counts = {
      total: evaluations.length,
      open: evaluations.filter((item) => item.order.stage !== "DELIVERED").length,
      late: evaluations.filter((item) => item.riskStatus === "LATE").length,
      atRisk: evaluations.filter((item) => item.riskStatus === "AT_RISK").length,
      onTrack: evaluations.filter((item) => item.riskStatus === "ON_TRACK").length,
      delivered: evaluations.filter((item) => item.riskStatus === "DELIVERED").length,
      onHold: evaluations.filter((item) => item.order.stage === "ON_HOLD").length,
    };

    expect(counts).toEqual({
      total: 12,
      open: 11,
      late: 4,
      atRisk: 4,
      onTrack: 3,
      delivered: 1,
      onHold: 2,
    });
  });

  it("allows releasing legacy PT-1009 despite its null holdReason", () => {
    const pt1009 = SAMPLE_ORDERS.find((order) => order.reference === "PT-1009");
    if (!pt1009) {
      throw new Error("Expected PT-1009 to exist in data/orders.json");
    }
    expect(pt1009.holdReason).toBeNull();

    const result = applyOrderTransition(
      pt1009,
      { action: "RELEASE_HOLD", actorName: "Operations Lead" },
      REFERENCE_DATE
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.orderPatch).toEqual({
        stage: "DOCS_CHECKED",
        stageSince: REFERENCE_DATE,
        heldFrom: null,
        holdReason: null,
      });
    }
  });
});
