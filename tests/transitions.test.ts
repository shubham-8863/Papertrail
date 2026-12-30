import { describe, expect, it } from "vitest";
import {
  applyOrderTransition,
  getAvailableActions,
  getNextStage,
} from "@/domain/transitions";
import type { HoldableOrderStage, NormalOrderStage, OrderStage } from "@/domain/types";

const REF_DATE = "2027-01-11";

describe("stage transitions", () => {
  const normalFlow: ReadonlyArray<[NormalOrderStage, NormalOrderStage]> = [
    ["RECEIVED", "DOCS_CHECKED"],
    ["DOCS_CHECKED", "SUBMITTED"],
    ["SUBMITTED", "ISSUED"],
    ["ISSUED", "DELIVERED"],
  ];

  const holdableStages: readonly HoldableOrderStage[] = [
    "RECEIVED",
    "DOCS_CHECKED",
    "SUBMITTED",
    "ISSUED",
  ];

  it("advances every normal stage exactly one step forward", () => {
    for (const [fromStage, expectedNext] of normalFlow) {
      expect(getNextStage(fromStage)).toBe(expectedNext);

      const order = Object.freeze({
        stage: fromStage,
        stageSince: "2027-01-05",
        heldFrom: null,
        holdReason: null,
      });

      const result = applyOrderTransition(
        order,
        { action: "ADVANCE", actorName: "  Asha Ops  " },
        REF_DATE
      );

      expect(result).toEqual({
        ok: true,
        orderPatch: {
          stage: expectedNext,
          stageSince: REF_DATE,
          heldFrom: null,
          holdReason: null,
        },
        historyEntry: {
          action: "ADVANCE",
          fromStage,
          toStage: expectedNext,
          actorName: "Asha Ops",
          reason: null,
        },
      });
    }
  });

  it("accepts explicit targetStage only when it equals the immediate next stage", () => {
    const order = {
      stage: "RECEIVED" as const,
      stageSince: "2027-01-05",
      heldFrom: null,
      holdReason: null,
    };

    const valid = applyOrderTransition(
      order,
      { action: "ADVANCE", actorName: "Sam", targetStage: "DOCS_CHECKED" },
      REF_DATE
    );
    expect(valid.ok).toBe(true);

    const invalidTargets: OrderStage[] = ["RECEIVED", "SUBMITTED", "ISSUED", "DELIVERED", "ON_HOLD"];
    for (const targetStage of invalidTargets) {
      const rejected = applyOrderTransition(
        order,
        { action: "ADVANCE", actorName: "Sam", targetStage },
        REF_DATE
      );
      expect(rejected.ok).toBe(false);
      if (!rejected.ok) {
        expect(rejected.code).toBe("INVALID_TARGET_STAGE");
      }
    }
  });

  it("rejects backward moves", () => {
    const order = {
      stage: "SUBMITTED" as const,
      stageSince: "2027-01-05",
      heldFrom: null,
      holdReason: null,
    };

    const rejected = applyOrderTransition(
      order,
      { action: "ADVANCE", actorName: "Sam", targetStage: "DOCS_CHECKED" },
      REF_DATE
    );
    expect(rejected.ok).toBe(false);
    if (!rejected.ok) {
      expect(rejected.code).toBe("INVALID_TARGET_STAGE");
    }
  });

  it("allows HOLD from every eligible active stage with trimmed reason and actor", () => {
    for (const stage of holdableStages) {
      const order = Object.freeze({
        stage,
        stageSince: "2027-01-04",
        heldFrom: null,
        holdReason: null,
      });

      const result = applyOrderTransition(
        order,
        { action: "HOLD", actorName: " Maya ", reason: "  Awaiting clearer scan  " },
        REF_DATE
      );

      expect(result).toEqual({
        ok: true,
        orderPatch: {
          stage: "ON_HOLD",
          stageSince: REF_DATE,
          heldFrom: stage,
          holdReason: "Awaiting clearer scan",
        },
        historyEntry: {
          action: "HOLD",
          fromStage: stage,
          toStage: "ON_HOLD",
          actorName: "Maya",
          reason: "Awaiting clearer scan",
        },
      });
    }
  });

  it("releases a hold back to each eligible stage and clears hold metadata", () => {
    for (const heldFrom of holdableStages) {
      const order = Object.freeze({
        stage: "ON_HOLD" as const,
        stageSince: "2027-01-06",
        heldFrom,
        holdReason: "Missing document",
      });

      const result = applyOrderTransition(
        order,
        { action: "RELEASE_HOLD", actorName: "  Raj  " },
        REF_DATE
      );

      expect(result).toEqual({
        ok: true,
        orderPatch: {
          stage: heldFrom,
          stageSince: REF_DATE,
          heldFrom: null,
          holdReason: null,
        },
        historyEntry: {
          action: "RELEASE_HOLD",
          fromStage: "ON_HOLD",
          toStage: heldFrom,
          actorName: "Raj",
          reason: "Missing document",
        },
      });
    }
  });

  it("permits releasing a legacy ON_HOLD order with null holdReason (PT-1009)", () => {
    const legacyHeld = Object.freeze({
      stage: "ON_HOLD" as const,
      stageSince: "2026-12-29",
      heldFrom: "DOCS_CHECKED" as const,
      holdReason: null,
    });

    expect(getAvailableActions(legacyHeld)).toEqual(["RELEASE_HOLD"]);

    const result = applyOrderTransition(
      legacyHeld,
      { action: "RELEASE_HOLD", actorName: "Ops Lead" },
      REF_DATE
    );
    expect(result).toEqual({
      ok: true,
      orderPatch: {
        stage: "DOCS_CHECKED",
        stageSince: REF_DATE,
        heldFrom: null,
        holdReason: null,
      },
      historyEntry: {
        action: "RELEASE_HOLD",
        fromStage: "ON_HOLD",
        toStage: "DOCS_CHECKED",
        actorName: "Ops Lead",
        reason: null,
      },
    });
  });

  it("rejects blank or whitespace-only hold reasons", () => {
    const order = {
      stage: "RECEIVED" as const,
      stageSince: "2027-01-07",
      heldFrom: null,
      holdReason: null,
    };

    for (const reason of ["", "   ", "\t\n"]) {
      const result = applyOrderTransition(
        order,
        { action: "HOLD", actorName: "Ops", reason },
        REF_DATE
      );
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.code).toBe("INVALID_REASON");
      }
    }
  });

  it("trims previous hold reason into release history and converts blank reason to null", () => {
    const paddedHoldOrder = {
      stage: "ON_HOLD" as const,
      stageSince: "2027-01-06",
      heldFrom: "SUBMITTED" as const,
      holdReason: "  Awaiting apostille stamp  ",
    };

    const paddedResult = applyOrderTransition(
      paddedHoldOrder,
      { action: "RELEASE_HOLD", actorName: "Raj" },
      REF_DATE
    );
    expect(paddedResult).toEqual({
      ok: true,
      orderPatch: {
        stage: "SUBMITTED",
        stageSince: REF_DATE,
        heldFrom: null,
        holdReason: null,
      },
      historyEntry: {
        action: "RELEASE_HOLD",
        fromStage: "ON_HOLD",
        toStage: "SUBMITTED",
        actorName: "Raj",
        reason: "Awaiting apostille stamp",
      },
    });

    const blankHoldOrder = {
      ...paddedHoldOrder,
      holdReason: "   \t  ",
    };
    const blankResult = applyOrderTransition(
      blankHoldOrder,
      { action: "RELEASE_HOLD", actorName: "Raj" },
      REF_DATE
    );
    expect(blankResult).toMatchObject({
      ok: true,
      orderPatch: {
        stage: "SUBMITTED",
        heldFrom: null,
        holdReason: null,
      },
      historyEntry: {
        action: "RELEASE_HOLD",
        reason: null,
      },
    });
  });

  it("rejects blank or whitespace-only actor names for all actions", () => {
    const activeOrder = {
      stage: "RECEIVED" as const,
      stageSince: "2027-01-07",
      heldFrom: null,
      holdReason: null,
    };
    const heldOrder = {
      stage: "ON_HOLD" as const,
      stageSince: "2027-01-07",
      heldFrom: "RECEIVED" as const,
      holdReason: "Scan issue",
    };

    for (const actorName of ["", "   ", "\n"]) {
      expect(
        applyOrderTransition(activeOrder, { action: "ADVANCE", actorName }, REF_DATE)
      ).toMatchObject({ ok: false, code: "INVALID_ACTOR" });
      expect(
        applyOrderTransition(
          activeOrder,
          { action: "HOLD", actorName, reason: "Valid reason" },
          REF_DATE
        )
      ).toMatchObject({ ok: false, code: "INVALID_ACTOR" });
      expect(
        applyOrderTransition(heldOrder, { action: "RELEASE_HOLD", actorName }, REF_DATE)
      ).toMatchObject({ ok: false, code: "INVALID_ACTOR" });
    }
  });

  it("rejects Unicode control and format characters in actor names while allowing international names", () => {
    const activeOrder = {
      stage: "RECEIVED" as const,
      stageSince: "2027-01-07",
      heldFrom: null,
      holdReason: null,
    };

    const disallowedNames = [
      "Asha\u0000Menon", // NUL
      "Asha\nMenon", // newline
      "Asha\rMenon", // carriage return
      "Asha\tMenon", // tab
      "Asha\u200BMenon", // zero-width space
      "Asha\u200DMenon", // zero-width joiner
      "\uFEFFAsha", // BOM / format char
      "Asha\u202EMenon", // RTL override
      "\u2066Asha\u2069", // bidi isolate
    ];

    for (const actorName of disallowedNames) {
      expect(
        applyOrderTransition(activeOrder, { action: "ADVANCE", actorName }, REF_DATE)
      ).toMatchObject({ ok: false, code: "INVALID_ACTOR" });
    }

    const validInternationalNames = [
      "José García",
      "Søren Kierkegaard",
      "Mary O'Connor-Smith",
      "Anne-Marie D’Angelo",
      "प्रिया नायर",
      "田中 芽衣",
    ];

    for (const actorName of validInternationalNames) {
      const result = applyOrderTransition(
        activeOrder,
        { action: "ADVANCE", actorName: `  ${actorName}  ` },
        REF_DATE
      );
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.historyEntry.actorName).toBe(actorName);
      }
    }
  });

  it("rejects re-holding and advancing directly from ON_HOLD", () => {
    const heldOrder = {
      stage: "ON_HOLD" as const,
      stageSince: "2027-01-06",
      heldFrom: "SUBMITTED" as const,
      holdReason: "Pending confirmation",
    };

    expect(
      applyOrderTransition(
        heldOrder,
        { action: "HOLD", actorName: "Ops", reason: "Second hold" },
        REF_DATE
      )
    ).toMatchObject({ ok: false, code: "ORDER_ON_HOLD" });

    expect(
      applyOrderTransition(heldOrder, { action: "ADVANCE", actorName: "Ops" }, REF_DATE)
    ).toMatchObject({ ok: false, code: "ORDER_ON_HOLD" });
  });

  it("rejects releasing a non-held order", () => {
    for (const stage of holdableStages) {
      const order = {
        stage,
        stageSince: "2027-01-06",
        heldFrom: null,
        holdReason: null,
      };
      expect(
        applyOrderTransition(order, { action: "RELEASE_HOLD", actorName: "Ops" }, REF_DATE)
      ).toMatchObject({ ok: false, code: "ORDER_NOT_ON_HOLD" });
    }
  });

  it("rejects releasing ON_HOLD when heldFrom is missing, DELIVERED, or ON_HOLD", () => {
    const invalidHeldFromValues: Array<OrderStage | null> = [null, "DELIVERED", "ON_HOLD"];

    for (const heldFrom of invalidHeldFromValues) {
      const brokenOrder = {
        stage: "ON_HOLD" as const,
        stageSince: "2027-01-06",
        heldFrom,
        holdReason: "Corrupted record",
      };

      expect(getAvailableActions(brokenOrder)).toEqual([]);
      expect(
        applyOrderTransition(brokenOrder, { action: "RELEASE_HOLD", actorName: "Ops" }, REF_DATE)
      ).toMatchObject({ ok: false, code: "INVALID_HELD_FROM" });
    }
  });

  it("rejects all mutations on DELIVERED orders", () => {
    const delivered = {
      stage: "DELIVERED" as const,
      stageSince: "2027-01-05",
      heldFrom: null,
      holdReason: null,
    };

    expect(getNextStage("DELIVERED")).toBeNull();
    expect(getAvailableActions(delivered)).toEqual([]);

    expect(
      applyOrderTransition(delivered, { action: "ADVANCE", actorName: "Ops" }, REF_DATE)
    ).toMatchObject({ ok: false, code: "ORDER_DELIVERED" });
    expect(
      applyOrderTransition(
        delivered,
        { action: "HOLD", actorName: "Ops", reason: "Mistake" },
        REF_DATE
      )
    ).toMatchObject({ ok: false, code: "ORDER_DELIVERED" });
    expect(
      applyOrderTransition(delivered, { action: "RELEASE_HOLD", actorName: "Ops" }, REF_DATE)
    ).toMatchObject({ ok: false, code: "ORDER_DELIVERED" });
  });

  it("does not mutate the input order object on successful or rejected transitions", () => {
    const original = {
      stage: "ON_HOLD" as const,
      stageSince: "2027-01-06",
      heldFrom: "RECEIVED" as const,
      holdReason: "Passport scan unreadable",
    };
    const snapshot = { ...original };

    const result = applyOrderTransition(
      original,
      { action: "RELEASE_HOLD", actorName: "Ops" },
      REF_DATE
    );
    expect(result.ok).toBe(true);
    expect(original).toEqual(snapshot);

    const rejected = applyOrderTransition(
      original,
      { action: "ADVANCE", actorName: "Ops" },
      REF_DATE
    );
    expect(rejected.ok).toBe(false);
    expect(original).toEqual(snapshot);
  });
});
