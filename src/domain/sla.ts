import { addWorkingDays, normalizeDateOnly } from "@/domain/dates";
import type {
  DateOnlyInput,
  DomainOrderState,
  RiskStatus,
  ServiceType,
} from "@/domain/types";

export const SERVICE_TARGET_WORKING_DAYS: Record<ServiceType, number> = {
  POLICE_CERT: 10,
  APOSTILLE: 7,
  FINGERPRINT: 3,
};

export const AT_RISK_WINDOW_WORKING_DAYS = 2;

export interface OrderSlaEvaluation {
  dueDate: string;
  riskStatus: RiskStatus;
}

/**
 * Calculates the service SLA due date (YYYY-MM-DD) from receivedOn and service type.
 * ON_HOLD status and neededBy do not affect this calculation.
 */
export function calculateDueDate(
  receivedOn: DateOnlyInput,
  service: ServiceType
): string {
  const targetWorkingDays = SERVICE_TARGET_WORKING_DAYS[service];
  if (targetWorkingDays === undefined) {
    throw new RangeError(`Unknown service type "${String(service)}".`);
  }

  return addWorkingDays(receivedOn, targetWorkingDays);
}

/**
 * Classifies order SLA risk strictly relative to the supplied reference date.
 * Classifications are mutually exclusive: DELIVERED, LATE, AT_RISK, ON_TRACK.
 */
export function classifyOrderRisk(
  order: Pick<DomainOrderState, "receivedOn" | "service" | "stage">,
  referenceDate: DateOnlyInput
): RiskStatus {
  if (order.stage === "DELIVERED") {
    return "DELIVERED";
  }

  const today = normalizeDateOnly(referenceDate);
  const dueDate = calculateDueDate(order.receivedOn, order.service);

  if (dueDate < today) {
    return "LATE";
  }

  const atRiskCutoff = addWorkingDays(today, AT_RISK_WINDOW_WORKING_DAYS);
  if (dueDate <= atRiskCutoff) {
    return "AT_RISK";
  }

  return "ON_TRACK";
}

export function evaluateOrderSla(
  order: Pick<DomainOrderState, "receivedOn" | "service" | "stage">,
  referenceDate: DateOnlyInput
): OrderSlaEvaluation {
  return {
    dueDate: calculateDueDate(order.receivedOn, order.service),
    riskStatus: classifyOrderRisk(order, referenceDate),
  };
}
