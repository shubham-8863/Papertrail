import { normalizeDateOnly } from "@/domain/dates";
import type {
  DateOnlyInput,
  DomainOrderState,
  HistoryAction,
  HoldableOrderStage,
  NormalOrderStage,
  OrderStage,
} from "@/domain/types";

export const NORMAL_STAGE_SEQUENCE: readonly NormalOrderStage[] = [
  "RECEIVED",
  "DOCS_CHECKED",
  "SUBMITTED",
  "ISSUED",
  "DELIVERED",
];

const HOLDABLE_STAGES: ReadonlySet<OrderStage> = new Set<HoldableOrderStage>([
  "RECEIVED",
  "DOCS_CHECKED",
  "SUBMITTED",
  "ISSUED",
]);

export type TransitionRequest =
  | { action: "ADVANCE"; actorName: string; targetStage?: OrderStage }
  | { action: "HOLD"; actorName: string; reason: string }
  | { action: "RELEASE_HOLD"; actorName: string };

export type TransitionErrorCode =
  | "INVALID_ACTOR"
  | "INVALID_REASON"
  | "ORDER_DELIVERED"
  | "ORDER_ON_HOLD"
  | "ORDER_NOT_ON_HOLD"
  | "INVALID_TARGET_STAGE"
  | "INVALID_HELD_FROM"
  | "INVALID_ACTION";

export interface TransitionOrderPatch {
  stage: OrderStage;
  stageSince: string;
  heldFrom: HoldableOrderStage | null;
  holdReason: string | null;
}

export interface TransitionHistoryDraft {
  action: HistoryAction;
  fromStage: OrderStage;
  toStage: OrderStage;
  actorName: string;
  reason: string | null;
}

export type TransitionResult =
  | {
      ok: true;
      orderPatch: TransitionOrderPatch;
      historyEntry: TransitionHistoryDraft;
    }
  | {
      ok: false;
      code: TransitionErrorCode;
      message: string;
    };

export function isHoldableStage(stage: OrderStage | null): stage is HoldableOrderStage {
  return stage !== null && HOLDABLE_STAGES.has(stage);
}

/**
 * Returns the immediate next normal stage, or null for DELIVERED / ON_HOLD.
 */
export function getNextStage(stage: OrderStage): NormalOrderStage | null {
  if (stage === "ON_HOLD") {
    return null;
  }

  const currentIndex = NORMAL_STAGE_SEQUENCE.indexOf(stage);
  if (currentIndex === -1 || currentIndex === NORMAL_STAGE_SEQUENCE.length - 1) {
    return null;
  }

  return NORMAL_STAGE_SEQUENCE[currentIndex + 1];
}

/**
 * Returns actions currently permitted for the order's stage state.
 */
export function getAvailableActions(
  order: Pick<DomainOrderState, "stage" | "heldFrom">
): HistoryAction[] {
  if (order.stage === "DELIVERED") {
    return [];
  }

  if (order.stage === "ON_HOLD") {
    return isHoldableStage(order.heldFrom) ? ["RELEASE_HOLD"] : [];
  }

  return ["ADVANCE", "HOLD"];
}

function reject(code: TransitionErrorCode, message: string): TransitionResult {
  return { ok: false, code, message };
}

const CONTROL_OR_FORMAT_CHAR_PATTERN = /[\p{Cc}\p{Cf}]/u;

/**
 * Validates and computes the result of a stage or hold transition without
 * mutating the input order object.
 */
export function applyOrderTransition(
  order: Pick<DomainOrderState, "stage" | "stageSince" | "heldFrom" | "holdReason">,
  request: TransitionRequest,
  referenceDate: DateOnlyInput
): TransitionResult {
  const today = normalizeDateOnly(referenceDate);
  const rawActorName = typeof request.actorName === "string" ? request.actorName : "";

  if (CONTROL_OR_FORMAT_CHAR_PATTERN.test(rawActorName)) {
    return reject(
      "INVALID_ACTOR",
      "Actor name contains invalid control or formatting characters."
    );
  }

  const actorName = rawActorName.trim();

  if (!actorName) {
    return reject("INVALID_ACTOR", "An actor name is required for every order change.");
  }

  if (order.stage === "DELIVERED") {
    return reject("ORDER_DELIVERED", "Delivered orders are terminal and cannot be modified.");
  }

  switch (request.action) {
    case "ADVANCE": {
      if (order.stage === "ON_HOLD") {
        return reject(
          "ORDER_ON_HOLD",
          "Cannot advance an on-hold order directly. Release the hold first."
        );
      }

      const nextStage = getNextStage(order.stage);
      if (nextStage === null) {
        return reject("ORDER_DELIVERED", "Order cannot advance past its current stage.");
      }

      if (request.targetStage !== undefined && request.targetStage !== nextStage) {
        return reject(
          "INVALID_TARGET_STAGE",
          `Invalid target stage "${request.targetStage}". Expected immediate next stage "${nextStage}".`
        );
      }

      return {
        ok: true,
        orderPatch: {
          stage: nextStage,
          stageSince: today,
          heldFrom: null,
          holdReason: null,
        },
        historyEntry: {
          action: "ADVANCE",
          fromStage: order.stage,
          toStage: nextStage,
          actorName,
          reason: null,
        },
      };
    }

    case "HOLD": {
      if (order.stage === "ON_HOLD") {
        return reject("ORDER_ON_HOLD", "Order is already on hold.");
      }

      if (!isHoldableStage(order.stage)) {
        return reject("ORDER_DELIVERED", "Delivered orders cannot be placed on hold.");
      }

      const reason = typeof request.reason === "string" ? request.reason.trim() : "";
      if (!reason) {
        return reject("INVALID_REASON", "A non-empty reason is required to place an order on hold.");
      }

      return {
        ok: true,
        orderPatch: {
          stage: "ON_HOLD",
          stageSince: today,
          heldFrom: order.stage,
          holdReason: reason,
        },
        historyEntry: {
          action: "HOLD",
          fromStage: order.stage,
          toStage: "ON_HOLD",
          actorName,
          reason,
        },
      };
    }

    case "RELEASE_HOLD": {
      if (order.stage !== "ON_HOLD") {
        return reject("ORDER_NOT_ON_HOLD", "Only on-hold orders can be released from hold.");
      }

      if (!isHoldableStage(order.heldFrom)) {
        return reject(
          "INVALID_HELD_FROM",
          "Cannot release hold because heldFrom is missing or not a valid active stage."
        );
      }

      // Permits legacy held orders with null holdReason (e.g., PT-1009).
      const previousReason =
        typeof order.holdReason === "string" ? order.holdReason.trim() : "";

      return {
        ok: true,
        orderPatch: {
          stage: order.heldFrom,
          stageSince: today,
          heldFrom: null,
          holdReason: null,
        },
        historyEntry: {
          action: "RELEASE_HOLD",
          fromStage: "ON_HOLD",
          toStage: order.heldFrom,
          actorName,
          reason: previousReason.length > 0 ? previousReason : null,
        },
      };
    }

    default:
      return reject("INVALID_ACTION", "Unsupported order transition action.");
  }
}
