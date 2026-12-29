import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  buildWorkQueue,
  DAILY_WORK_QUEUE_CAPACITY,
  type WorkQueueInput,
} from "@/domain/prioritization";
import { evaluateOrderSla } from "@/domain/sla";
import type { DomainOrderState, OrderStage } from "@/domain/types";

const REFERENCE_DATE = "2027-01-11";

const SAMPLE_ORDERS: readonly DomainOrderState[] = JSON.parse(
  readFileSync(path.resolve(process.cwd(), "data/orders.json"), "utf8")
) as DomainOrderState[];

function makeOrder(overrides: Partial<WorkQueueInput> = {}): WorkQueueInput {
  return {
    reference: "PT-2000",
    service: "POLICE_CERT",
    receivedOn: "2026-12-24",
    stage: "RECEIVED",
    stageSince: "2027-01-04",
    neededBy: null,
    heldFrom: null,
    holdReason: null,
    ...overrides,
  };
}

describe("buildWorkQueue prioritization", () => {
  it("uses the earlier of SLA due date and customer neededBy date as effectiveDeadline", () => {
    const order = makeOrder({
      reference: "PT-2001",
      service: "POLICE_CERT",
      receivedOn: "2027-01-11",
      neededBy: "2027-01-15",
    });

    const sla = evaluateOrderSla(order, REFERENCE_DATE);
    const result = buildWorkQueue([order], REFERENCE_DATE);

    expect(result.recommended).toHaveLength(1);
    expect(result.recommended[0].dueDate).toBe(sla.dueDate);
    expect(result.recommended[0].effectiveDeadline).toBe("2027-01-15");
    expect(result.recommended[0].neededBy).toBe("2027-01-15");
  });

  it("falls back to SLA due date when neededBy is null", () => {
    const order = makeOrder({
      reference: "PT-2002",
      service: "APOSTILLE",
      receivedOn: "2027-01-11",
      neededBy: null,
    });

    const sla = evaluateOrderSla(order, REFERENCE_DATE);
    const result = buildWorkQueue([order], REFERENCE_DATE);

    expect(result.recommended[0].neededBy).toBeNull();
    expect(result.recommended[0].effectiveDeadline).toBe(sla.dueDate);
    expect(result.recommended[0].dueDate).toBe(sla.dueDate);
  });

  it("does not extend the SLA deadline when neededBy is later than dueDate", () => {
    const order = makeOrder({
      reference: "PT-2003",
      service: "FINGERPRINT",
      receivedOn: "2027-01-11",
      neededBy: "2027-02-10",
    });

    const sla = evaluateOrderSla(order, REFERENCE_DATE);
    const result = buildWorkQueue([order], REFERENCE_DATE);

    expect(result.recommended[0].dueDate).toBe(sla.dueDate);
    expect(result.recommended[0].effectiveDeadline).toBe(sla.dueDate);
  });

  it("excludes delivered orders from both recommended and blocked queues", () => {
    const orders: WorkQueueInput[] = [
      makeOrder({ reference: "PT-DEL-1", stage: "DELIVERED" }),
      makeOrder({ reference: "PT-ACT-1", stage: "RECEIVED" }),
    ];

    const result = buildWorkQueue(orders, REFERENCE_DATE);

    expect(result.recommended.map((item) => item.reference)).toEqual([
      "PT-ACT-1",
    ]);
    expect(result.blocked).toEqual([]);
    expect(result.actionableRemaining).toBe(0);
  });

  it("separates held orders into blocked without consuming actionable capacity", () => {
    const orders: WorkQueueInput[] = [
      ...Array.from({ length: DAILY_WORK_QUEUE_CAPACITY }, (_, idx) =>
        makeOrder({
          reference: `PT-ACT-${String(idx + 1).padStart(2, "0")}`,
          stage: "RECEIVED",
          receivedOn: "2027-01-05",
          stageSince: "2027-01-06",
        })
      ),
      makeOrder({
        reference: "PT-HOLD-1",
        stage: "ON_HOLD",
        heldFrom: "DOCS_CHECKED",
        holdReason: "Waiting on scan",
        receivedOn: "2026-12-20",
        stageSince: "2026-12-28",
      }),
    ];

    const result = buildWorkQueue(orders, REFERENCE_DATE);

    expect(result.dailyCapacity).toBe(DAILY_WORK_QUEUE_CAPACITY);
    expect(result.recommended).toHaveLength(DAILY_WORK_QUEUE_CAPACITY);
    expect(result.actionableRemaining).toBe(0);
    expect(result.blocked.map((item) => item.reference)).toEqual([
      "PT-HOLD-1",
    ]);
  });

  it("flags null, empty, and whitespace-only hold reasons on ON_HOLD orders", () => {
    const orders: WorkQueueInput[] = [
      makeOrder({
        reference: "PT-H-NULL",
        stage: "ON_HOLD",
        heldFrom: "RECEIVED",
        holdReason: null,
      }),
      makeOrder({
        reference: "PT-H-EMPTY",
        stage: "ON_HOLD",
        heldFrom: "RECEIVED",
        holdReason: "",
      }),
      makeOrder({
        reference: "PT-H-SPACE",
        stage: "ON_HOLD",
        heldFrom: "RECEIVED",
        holdReason: "   \t\n  ",
      }),
      makeOrder({
        reference: "PT-H-OK",
        stage: "ON_HOLD",
        heldFrom: "RECEIVED",
        holdReason: "Missing notarization",
      }),
    ];

    const result = buildWorkQueue(orders, REFERENCE_DATE);
    const byRef = new Map(
      result.blocked.map((item) => [item.reference, item])
    );

    expect(byRef.get("PT-H-NULL")?.holdReasonMissing).toBe(true);
    expect(byRef.get("PT-H-EMPTY")?.holdReasonMissing).toBe(true);
    expect(byRef.get("PT-H-SPACE")?.holdReasonMissing).toBe(true);
    expect(byRef.get("PT-H-OK")?.holdReasonMissing).toBe(false);
  });

  it("ranks by effectiveDeadline, dueDate, stageSince, and reference in order", () => {
    const orders: WorkQueueInput[] = [
      makeOrder({
        reference: "PT-TIE-B",
        service: "FINGERPRINT",
        receivedOn: "2027-01-11",
        neededBy: "2027-01-12",
        stageSince: "2027-01-05",
      }),
      makeOrder({
        reference: "PT-TIE-A",
        service: "FINGERPRINT",
        receivedOn: "2027-01-11",
        neededBy: "2027-01-12",
        stageSince: "2027-01-05",
      }),
      makeOrder({
        reference: "PT-AGE-NEW",
        service: "FINGERPRINT",
        receivedOn: "2027-01-11",
        neededBy: "2027-01-12",
        stageSince: "2027-01-09",
      }),
      makeOrder({
        reference: "PT-DUE-LATER",
        service: "POLICE_CERT",
        receivedOn: "2027-01-11",
        neededBy: "2027-01-12",
        stageSince: "2027-01-01",
      }),
      makeOrder({
        reference: "PT-EFF-EARLIER",
        service: "POLICE_CERT",
        receivedOn: "2027-01-11",
        neededBy: "2027-01-11",
        stageSince: "2027-01-10",
      }),
    ];

    const result = buildWorkQueue(orders, REFERENCE_DATE);

    expect(result.recommended.map((item) => item.reference)).toEqual([
      "PT-EFF-EARLIER",
      "PT-TIE-A",
      "PT-TIE-B",
      "PT-AGE-NEW",
      "PT-DUE-LATER",
    ]);

    expect(result.recommended.map((item) => item.rank)).toEqual([
      1, 2, 3, 4, 5,
    ]);
  });

  it("caps synthetic 40 actionable orders at 10 recommendations with 30 remaining", () => {
    const orders: WorkQueueInput[] = Array.from(
      { length: 40 },
      (_, idx) =>
        makeOrder({
          reference: `PT-SYN-${String(idx + 1).padStart(2, "0")}`,
          service: "APOSTILLE",
          receivedOn: "2027-01-04",
          stageSince: `2027-01-${String((idx % 9) + 1).padStart(2, "0")}`,
        })
    );

    const result = buildWorkQueue(orders, REFERENCE_DATE);

    expect(result.dailyCapacity).toBe(10);
    expect(result.recommended).toHaveLength(10);
    expect(result.actionableRemaining).toBe(30);
    expect(result.recommended.map((item) => item.rank)).toEqual([
      1, 2, 3, 4, 5, 6, 7, 8, 9, 10,
    ]);
  });

  it("handles fewer than 10 actionable orders correctly", () => {
    const orders: WorkQueueInput[] = Array.from(
      { length: 4 },
      (_, idx) =>
        makeOrder({
          reference: `PT-FEW-${idx + 1}`,
          stage: "DOCS_CHECKED",
        })
    );

    const result = buildWorkQueue(orders, REFERENCE_DATE);

    expect(result.recommended).toHaveLength(4);
    expect(result.actionableRemaining).toBe(0);
    expect(result.dailyCapacity).toBe(DAILY_WORK_QUEUE_CAPACITY);
  });

  it("handles empty datasets cleanly", () => {
    const result = buildWorkQueue([], REFERENCE_DATE);

    expect(result).toEqual({
      recommended: [],
      blocked: [],
      actionableRemaining: 0,
      dailyCapacity: DAILY_WORK_QUEUE_CAPACITY,
    });
  });

  it("does not mutate the input array or order objects", () => {
    const input = SAMPLE_ORDERS.map((order) => ({ ...order }));
    const snapshot = JSON.stringify(input);

    buildWorkQueue(input, REFERENCE_DATE);

    expect(JSON.stringify(input)).toBe(snapshot);
  });

  it("produces deterministic ranking regardless of input order", () => {
    const forward = buildWorkQueue(SAMPLE_ORDERS, REFERENCE_DATE);

    const reversed = buildWorkQueue(
      [...SAMPLE_ORDERS].reverse(),
      REFERENCE_DATE
    );

    const interleaved = buildWorkQueue(
      SAMPLE_ORDERS.filter((_, i) => i % 2 === 1).concat(
        SAMPLE_ORDERS.filter((_, i) => i % 2 === 0)
      ),
      REFERENCE_DATE
    );

    expect(reversed.recommended.map((o) => o.reference)).toEqual(
      forward.recommended.map((o) => o.reference)
    );

    expect(interleaved.recommended.map((o) => o.reference)).toEqual(
      forward.recommended.map((o) => o.reference)
    );

    expect(reversed.blocked.map((o) => o.reference)).toEqual(
      forward.blocked.map((o) => o.reference)
    );
  });

  it("maps suggestedNextAction to each order stage", () => {
    const cases: Array<{ stage: OrderStage; expected: string }> = [
      { stage: "RECEIVED", expected: "Check documents." },
      { stage: "DOCS_CHECKED", expected: "Submit documents." },
      { stage: "SUBMITTED", expected: "Follow up on issuance." },
      { stage: "ISSUED", expected: "Arrange delivery." },
      { stage: "ON_HOLD", expected: "Review blocker." },
    ];

    const orders = cases.map((c, idx) =>
      makeOrder({
        reference: `PT-STG-${idx + 1}`,
        stage: c.stage,
        heldFrom: c.stage === "ON_HOLD" ? "RECEIVED" : null,
        holdReason: c.stage === "ON_HOLD" ? "Pending check" : null,
      })
    );

    const result = buildWorkQueue(orders, REFERENCE_DATE);
    const allItems = [...result.recommended, ...result.blocked];

    for (const c of cases) {
      const match = allItems.find((item) => item.stage === c.stage);
      expect(match?.suggestedNextAction).toBe(c.expected);
    }
  });

  it("matches the expected seeded dataset ranking and blocked orders", () => {
    const result = buildWorkQueue(SAMPLE_ORDERS, REFERENCE_DATE);

    expect(result.recommended.map((item) => item.reference)).toEqual([
      "PT-1001",
      "PT-1012",
      "PT-1010",
      "PT-1002",
      "PT-1003",
      "PT-1007",
      "PT-1008",
      "PT-1011",
      "PT-1006",
    ]);

    expect(result.blocked.map((item) => item.reference)).toEqual([
      "PT-1009",
      "PT-1004",
    ]);

    expect(result.actionableRemaining).toBe(0);
    expect(result.dailyCapacity).toBe(10);
  });
});