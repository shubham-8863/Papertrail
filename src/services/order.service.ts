import { formatDateOnly, parseDateOnly } from "@/domain/dates";
import { evaluateOrderSla } from "@/domain/sla";
import { applyOrderTransition, getAvailableActions } from "@/domain/transitions";
import type { TransitionRequest } from "@/domain/transitions";
import type {
  HistoryAction,
  OrderStage,
  RiskStatus,
  ServiceType,
} from "@/domain/types";
import { getReferenceDate } from "@/lib/config";
import { prisma } from "@/lib/prisma";
import { ServiceError } from "@/lib/api-response";
import { normalizeReference } from "@/lib/validation";
import type { TransitionBodyInput } from "@/lib/validation";
import { buildWorkQueue } from "@/domain/prioritization";
import type { WorkQueueResult } from "@/domain/prioritization";

const ORDER_SUMMARY_SELECT = {
  id: true,
  reference: true,
  customerName: true,
  service: true,
  receivedOn: true,
  stage: true,
  stageSince: true,
  neededBy: true,
  heldFrom: true,
  holdReason: true,
  version: true,
} as const;

interface SelectedOrderRow {
  id: string;
  reference: string;
  customerName: string;
  service: ServiceType;
  receivedOn: Date;
  stage: OrderStage;
  stageSince: Date;
  neededBy: Date | null;
  heldFrom: OrderStage | null;
  holdReason: string | null;
  version: number;
}

interface SelectedHistoryRow {
  id: string;
  action: HistoryAction;
  fromStage: OrderStage;
  toStage: OrderStage;
  actorName: string;
  reason: string | null;
  createdAt: Date;
}

export interface OrderSummaryDto {
  reference: string;
  customerName: string;
  service: ServiceType;
  stage: OrderStage;
  receivedOn: string;
  stageSince: string;
  neededBy: string | null;
  dueDate: string;
  riskStatus: RiskStatus;
  heldFrom: OrderStage | null;
  holdReason: string | null;
  holdReasonMissing: boolean;
  version: number;
  availableActions: HistoryAction[];
}

export interface OrderHistoryDto {
  id: string;
  action: HistoryAction;
  fromStage: OrderStage;
  toStage: OrderStage;
  actorName: string;
  reason: string | null;
  createdAt: string;
}

export interface OrderDetailDto extends OrderSummaryDto {
  history: OrderHistoryDto[];
}

export interface OrderCountsDto {
  total: number;
  open: number;
  late: number;
  atRisk: number;
  onTrack: number;
  delivered: number;
  onHold: number;
}

export interface OrderListResultDto {
  referenceDate: string;
  orders: OrderSummaryDto[];
  overallCounts: OrderCountsDto;
  filteredCount: number;
  workQueue: WorkQueueResult;
}

const RISK_SORT_PRIORITY: Record<RiskStatus, number> = {
  LATE: 0,
  AT_RISK: 1,
  ON_TRACK: 2,
  DELIVERED: 3,
};

function mapOrderToSummary(
  row: SelectedOrderRow,
  referenceDate: string
): OrderSummaryDto {
  const sla = evaluateOrderSla(
    {
      receivedOn: row.receivedOn,
      service: row.service,
      stage: row.stage,
    },
    referenceDate
  );

  return {
    reference: row.reference,
    customerName: row.customerName,
    service: row.service,
    stage: row.stage,
    receivedOn: formatDateOnly(row.receivedOn),
    stageSince: formatDateOnly(row.stageSince),
    neededBy: row.neededBy ? formatDateOnly(row.neededBy) : null,
    dueDate: sla.dueDate,
    riskStatus: sla.riskStatus,
    heldFrom: row.heldFrom,
    holdReason: row.holdReason,
    holdReasonMissing: row.stage === "ON_HOLD" && row.holdReason === null,
    version: row.version,
    availableActions: getAvailableActions({
      stage: row.stage,
      heldFrom: row.heldFrom,
    }),
  };
}

function mapHistoryRow(row: SelectedHistoryRow): OrderHistoryDto {
  return {
    id: row.id,
    action: row.action,
    fromStage: row.fromStage,
    toStage: row.toStage,
    actorName: row.actorName,
    reason: row.reason,
    createdAt: row.createdAt.toISOString(),
  };
}

function computeCounts(orders: readonly OrderSummaryDto[]): OrderCountsDto {
  const counts: OrderCountsDto = {
    total: orders.length,
    open: 0,
    late: 0,
    atRisk: 0,
    onTrack: 0,
    delivered: 0,
    onHold: 0,
  };

  for (const order of orders) {
    if (order.stage !== "DELIVERED") {
      counts.open += 1;
    }
    if (order.stage === "ON_HOLD") {
      counts.onHold += 1;
    }
    if (order.riskStatus === "LATE") {
      counts.late += 1;
    } else if (order.riskStatus === "AT_RISK") {
      counts.atRisk += 1;
    } else if (order.riskStatus === "ON_TRACK") {
      counts.onTrack += 1;
    } else if (order.riskStatus === "DELIVERED") {
      counts.delivered += 1;
    }
  }

  return counts;
}

function compareOrders(left: OrderSummaryDto, right: OrderSummaryDto): number {
  const riskDiff = RISK_SORT_PRIORITY[left.riskStatus] - RISK_SORT_PRIORITY[right.riskStatus];
  if (riskDiff !== 0) {
    return riskDiff;
  }

  if (left.dueDate !== right.dueDate) {
    return left.dueDate < right.dueDate ? -1 : 1;
  }

  return left.reference.localeCompare(right.reference);
}

/**
 * Returns the operations order list with overall counts and optional AND filters.
 * Note: Risk status is computed dynamically (not stored in DB), so filtering by
 * risk happens in memory after fetching rows. This is simple and fast for the
 * small dataset here; for very large datasets, date-range bounds could be pushed
 * down into SQL based on each service's working-day target.
 */
export async function listOrders(
  filters: { stage?: OrderStage; risk?: RiskStatus } = {},
  referenceDate: string = getReferenceDate()
): Promise<OrderListResultDto> {
  const rows = await prisma.order.findMany({
    select: ORDER_SUMMARY_SELECT,
    orderBy: { reference: "asc" },
  });

  const summaries = rows
    .map((row) => mapOrderToSummary(row, referenceDate))
    .sort(compareOrders);

  const overallCounts = computeCounts(summaries);

  const filteredOrders = summaries.filter((order) => {
    if (filters.stage && order.stage !== filters.stage) {
      return false;
    }
    if (filters.risk && order.riskStatus !== filters.risk) {
      return false;
    }
    return true;
  });

  return {
    referenceDate,
    orders: filteredOrders,
    overallCounts,
    filteredCount: filteredOrders.length,
    workQueue: buildWorkQueue(
      summaries.map((order) => ({
        reference: order.reference,
        service: order.service,
        receivedOn: order.receivedOn,
        stage: order.stage,
        stageSince: order.stageSince,
        neededBy: order.neededBy,
        heldFrom: order.heldFrom,
        holdReason: order.holdReason,
      })),
      referenceDate
    ),
  };
}

export async function getOrderByReference(
  rawReference: string,
  referenceDate: string = getReferenceDate()
): Promise<OrderDetailDto> {
  const reference = normalizeReference(rawReference);

  const row = await prisma.order.findUnique({
    where: { reference },
    select: {
      ...ORDER_SUMMARY_SELECT,
      history: {
        select: {
          id: true,
          action: true,
          fromStage: true,
          toStage: true,
          actorName: true,
          reason: true,
          createdAt: true,
        },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      },
    },
  });

  if (!row) {
    throw new ServiceError(404, "ORDER_NOT_FOUND", `Order ${reference} was not found.`);
  }

  return {
    ...mapOrderToSummary(row, referenceDate),
    history: row.history.map(mapHistoryRow),
  };
}

function toTransitionRequest(input: TransitionBodyInput): TransitionRequest {
  if (input.action === "ADVANCE") {
    return {
      action: "ADVANCE",
      actorName: input.actorName,
      targetStage: input.targetStage,
    };
  }

  if (input.action === "HOLD") {
    return {
      action: "HOLD",
      actorName: input.actorName,
      reason: input.reason ?? "",
    };
  }

  return {
    action: "RELEASE_HOLD",
    actorName: input.actorName,
  };
}

export async function transitionOrder(
  rawReference: string,
  input: TransitionBodyInput,
  referenceDate: string = getReferenceDate()
): Promise<OrderSummaryDto> {
  const reference = normalizeReference(rawReference);

  const existing = await prisma.order.findUnique({
    where: { reference },
    select: ORDER_SUMMARY_SELECT,
  });

  if (!existing) {
    throw new ServiceError(404, "ORDER_NOT_FOUND", `Order ${reference} was not found.`);
  }

  if (existing.version !== input.expectedVersion) {
    throw new ServiceError(
      409,
      "VERSION_CONFLICT",
      "This order was modified by another user. Reload the latest version and try again."
    );
  }

  const transition = applyOrderTransition(
    {
      stage: existing.stage,
      stageSince: existing.stageSince,
      heldFrom: existing.heldFrom,
      holdReason: existing.holdReason,
    },
    toTransitionRequest(input),
    referenceDate
  );

  if (!transition.ok) {
    throw new ServiceError(422, transition.code, transition.message);
  }

  const updatedRow = await prisma.$transaction(async (tx) => {
    // Conditional update protects against concurrent mutations between read and write.
    const updateResult = await tx.order.updateMany({
      where: {
        id: existing.id,
        version: input.expectedVersion,
      },
      data: {
        stage: transition.orderPatch.stage,
        stageSince: parseDateOnly(transition.orderPatch.stageSince),
        heldFrom: transition.orderPatch.heldFrom,
        holdReason: transition.orderPatch.holdReason,
        version: { increment: 1 },
      },
    });

    if (updateResult.count !== 1) {
      throw new ServiceError(
        409,
        "VERSION_CONFLICT",
        "This order was modified concurrently. Reload the latest version and try again."
      );
    }

    await tx.orderHistory.create({
      data: {
        orderId: existing.id,
        action: transition.historyEntry.action,
        fromStage: transition.historyEntry.fromStage,
        toStage: transition.historyEntry.toStage,
        actorName: transition.historyEntry.actorName,
        reason: transition.historyEntry.reason,
      },
    });

    return tx.order.findUniqueOrThrow({
      where: { id: existing.id },
      select: ORDER_SUMMARY_SELECT,
    });
  });

  return mapOrderToSummary(updatedRow, referenceDate);
}
