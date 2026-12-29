import { normalizeDateOnly } from "@/domain/dates";
import { evaluateOrderSla } from "@/domain/sla";
import type { DomainOrderState, RiskStatus } from "@/domain/types";

export const DAILY_WORK_QUEUE_CAPACITY = 10;

export interface WorkQueueOrder {
  reference: string;
  stage: DomainOrderState["stage"];
  stageSince: string;
  neededBy: string | null;
  holdReason: string | null;
  dueDate: string;
  effectiveDeadline: string;
  riskStatus: RiskStatus;
  explanation: string;
  suggestedNextAction: string;
  rank: number;
  holdReasonMissing: boolean;
}

export interface WorkQueueResult {
  recommended: WorkQueueOrder[];
  blocked: WorkQueueOrder[];
  actionableRemaining: number;
  dailyCapacity: number;
}

export type WorkQueueInput = DomainOrderState;

const MONTH_NAMES = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

function formatHumanDate(dateOnly: string): string {
  const [year, month, day] = dateOnly.split("-").map(Number);
  const monthName = MONTH_NAMES[month - 1];
  return monthName ? `${day} ${monthName} ${year}` : dateOnly;
}

function getSuggestedNextAction(stage: DomainOrderState["stage"]): string {
  switch (stage) {
    case "RECEIVED":
      return "Check documents.";
    case "DOCS_CHECKED":
      return "Submit documents.";
    case "SUBMITTED":
      return "Follow up on issuance.";
    case "ISSUED":
      return "Arrange delivery.";
    case "ON_HOLD":
      return "Review blocker.";
  }

  return "No action; order delivered.";
}

function buildExplanation(
  order: WorkQueueInput,
  referenceDate: string,
  dueDate: string,
  effectiveDeadline: string,
  riskStatus: RiskStatus
): string {
  const today = normalizeDateOnly(referenceDate);
  const neededBy = order.neededBy ? normalizeDateOnly(order.neededBy) : null;

  if (riskStatus === "LATE") {
    return `SLA overdue. SLA due ${formatHumanDate(dueDate)}; effective deadline ${formatHumanDate(effectiveDeadline)}.`;
  }

  if (dueDate === today) {
    return `SLA due today, ${formatHumanDate(dueDate)}; effective deadline ${formatHumanDate(effectiveDeadline)}.`;
  }

  if (neededBy && neededBy < dueDate) {
    if (neededBy === normalizeDateOnly(addCalendarDays(today, 1))) {
      return `Customer deadline is tomorrow, ${formatHumanDate(neededBy)}; it is earlier than the SLA deadline ${formatHumanDate(dueDate)}.`;
    }
    return `Customer needs this order before the SLA deadline: ${formatHumanDate(neededBy)} versus ${formatHumanDate(dueDate)}.`;
  }

  if (riskStatus === "AT_RISK") {
    return `SLA due within the next two working days, ${formatHumanDate(dueDate)}; effective deadline ${formatHumanDate(effectiveDeadline)}.`;
  }

  return `SLA due ${formatHumanDate(dueDate)}; effective deadline ${formatHumanDate(effectiveDeadline)}.`;
}

function addCalendarDays(input: Date | string, count: number): string {
  const date = typeof input === "string"
    ? new Date(`${input}T00:00:00.000Z`)
    : new Date(input);
  date.setUTCDate(date.getUTCDate() + count);
  return date.toISOString().slice(0, 10);
}

function compareString(left: string, right: string): number {
  return left < right ? -1 : left > right ? 1 : 0;
}

export function buildWorkQueue(
  orders: readonly WorkQueueInput[],
  referenceDate: string
): WorkQueueResult {
  const actionable: WorkQueueOrder[] = [];
  const blocked: WorkQueueOrder[] = [];
  const today = normalizeDateOnly(referenceDate);

  for (const order of orders) {
    if (order.stage === "DELIVERED") {
      continue;
    }

    const sla = evaluateOrderSla(order, today);
    const neededBy = order.neededBy ? normalizeDateOnly(order.neededBy) : null;
    const effectiveDeadline = neededBy && neededBy < sla.dueDate
      ? neededBy
      : sla.dueDate;
    const item: WorkQueueOrder = {
      reference: normalizeReference(order.reference),
      stage: order.stage,
      stageSince: normalizeDateOnly(order.stageSince),
      neededBy,
      holdReason: order.holdReason,
      dueDate: sla.dueDate,
      effectiveDeadline,
      riskStatus: sla.riskStatus,
      explanation: buildExplanation(order, today, sla.dueDate, effectiveDeadline, sla.riskStatus),
      suggestedNextAction: getSuggestedNextAction(order.stage),
      rank: 0,
      holdReasonMissing: order.stage === "ON_HOLD" && (order.holdReason === null || order.holdReason.trim().length === 0),
    };

    if (order.stage === "ON_HOLD") {
      blocked.push(item);
    } else {
      actionable.push(item);
    }
  }

  const compare = (left: WorkQueueOrder, right: WorkQueueOrder): number =>
    compareString(left.effectiveDeadline, right.effectiveDeadline) ||
    compareString(left.dueDate, right.dueDate) ||
    compareString(left.stageSince, right.stageSince) ||
    compareString(left.reference, right.reference);

  actionable.sort(compare);
  blocked.sort(compare);

  const recommended = actionable.slice(0, DAILY_WORK_QUEUE_CAPACITY).map((item, index) => ({
    ...item,
    rank: index + 1,
  }));

  return {
    recommended,
    blocked,
    actionableRemaining: Math.max(0, actionable.length - recommended.length),
    dailyCapacity: DAILY_WORK_QUEUE_CAPACITY,
  };
}

function normalizeReference(reference: string): string {
  return reference.trim().toUpperCase();
}