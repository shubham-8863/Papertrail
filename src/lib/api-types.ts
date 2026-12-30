import type {
  HistoryAction,
  OrderStage,
  RiskStatus,
  ServiceType,
} from "@/domain/types";

export interface ApiErrorPayload {
  error: {
    code: string;
    message: string;
    details?: Record<string, string[]>;
  };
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
  workQueue: WorkQueueResultDto;
}

export interface WorkQueueOrderDto {
  reference: string;
  stage: OrderStage;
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

export interface WorkQueueResultDto {
  recommended: WorkQueueOrderDto[];
  blocked: WorkQueueOrderDto[];
  actionableRemaining: number;
  dailyCapacity: number;
}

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
  estimatedTargetDate: string | null;
  targetDateNote: string;
}
