import { calculateDueDate } from "@/domain/sla";
import { NORMAL_STAGE_SEQUENCE } from "@/domain/transitions";
import type { NormalOrderStage, OrderStage, ServiceType } from "@/domain/types";
import { prisma } from "@/lib/prisma";
import { ServiceError } from "@/lib/api-response";
import { normalizeEmail, normalizeReference } from "@/lib/validation";

const SERVICE_LABELS: Record<ServiceType, string> = {
  POLICE_CERT: "Police certificate",
  APOSTILLE: "Apostille",
  FINGERPRINT: "Fingerprinting",
};

const STAGE_STEP_LABELS: Record<NormalOrderStage, string> = {
  RECEIVED: "Order received",
  DOCS_CHECKED: "Documents checked",
  SUBMITTED: "Submitted to authority",
  ISSUED: "Document issued",
  DELIVERED: "Delivered",
};

const STAGE_DESCRIPTIONS: Record<OrderStage, string> = {
  RECEIVED: "We have received your order and it is waiting to be checked by our team.",
  DOCS_CHECKED: "Your documents have been checked and are being prepared for submission.",
  SUBMITTED: "Your application has been submitted and is currently being processed.",
  ISSUED: "Your document has been issued and is being prepared for delivery.",
  DELIVERED: "Your document has been delivered.",
  ON_HOLD:
    "Your order is temporarily paused. Our team will contact you directly if we need anything else.",
};

export interface CustomerTrackingStepDto {
  label: string;
  completed: boolean;
  current: boolean;
}

export interface CustomerTrackingDto {
  reference: string;
  serviceLabel: string;
  statusLabel: string;
  statusDescription: string;
  progress: {
    currentStep: number;
    totalSteps: number;
    isOnHold: boolean;
    steps: CustomerTrackingStepDto[];
  };
  estimatedTargetDate: string;
  targetDateNote: string;
}

function resolveProgressIndex(stage: OrderStage, heldFrom: OrderStage | null): number {
  const effectiveStage: OrderStage = stage === "ON_HOLD" && heldFrom ? heldFrom : stage;
  const index = NORMAL_STAGE_SEQUENCE.findIndex((step) => step === effectiveStage);
  return index >= 0 ? index : 0;
}

/**
 * Looks up a customer's order using normalized reference + email and returns
 * an explicit privacy-safe allowlist only.
 * Demo limitation: reference + email lookup is not production-grade authentication.
 */
export async function trackOrder(
  rawReference: string,
  rawEmail: string
): Promise<CustomerTrackingDto> {
  const reference = normalizeReference(rawReference);
  const email = normalizeEmail(rawEmail);

  const order = await prisma.order.findFirst({
    where: {
      reference,
      email,
    },
    select: {
      reference: true,
      service: true,
      stage: true,
      receivedOn: true,
      heldFrom: true,
    },
  });

  if (!order) {
    throw new ServiceError(
      404,
      "TRACKING_NOT_FOUND",
      "We could not find an order matching that reference and email address."
    );
  }

  const isOnHold = order.stage === "ON_HOLD";
  const currentIndex = resolveProgressIndex(order.stage, order.heldFrom);
  const steps: CustomerTrackingStepDto[] = NORMAL_STAGE_SEQUENCE.map((step, index) => ({
    label: STAGE_STEP_LABELS[step],
    completed: index < currentIndex || order.stage === "DELIVERED",
    current: index === currentIndex && order.stage !== "DELIVERED",
  }));

  return {
    reference: order.reference,
    serviceLabel: SERVICE_LABELS[order.service],
    statusLabel:
      order.stage === "ON_HOLD"
        ? "Paused — action needed"
        : STAGE_STEP_LABELS[order.stage],
    statusDescription: STAGE_DESCRIPTIONS[order.stage],
    progress: {
      currentStep: currentIndex + 1,
      totalSteps: NORMAL_STAGE_SEQUENCE.length,
      isOnHold,
      steps,
    },
    estimatedTargetDate: calculateDueDate(order.receivedOn, order.service),
    targetDateNote:
      "Estimated service target date based on Monday–Friday working days. This is an estimate, not a guaranteed delivery date.",
  };
}
