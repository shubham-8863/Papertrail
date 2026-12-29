export type ServiceType = "POLICE_CERT" | "APOSTILLE" | "FINGERPRINT";

export type OrderStage =
  | "RECEIVED"
  | "DOCS_CHECKED"
  | "SUBMITTED"
  | "ISSUED"
  | "DELIVERED"
  | "ON_HOLD";

export type NormalOrderStage = Exclude<OrderStage, "ON_HOLD">;

export type HoldableOrderStage = Exclude<NormalOrderStage, "DELIVERED">;

export type HistoryAction = "ADVANCE" | "HOLD" | "RELEASE_HOLD";

export type RiskStatus = "LATE" | "AT_RISK" | "ON_TRACK" | "DELIVERED";

export type DateOnlyInput = string | Date;

export interface DomainOrderState {
  reference: string;
  service: ServiceType;
  receivedOn: DateOnlyInput;
  stage: OrderStage;
  stageSince: DateOnlyInput;
  neededBy: DateOnlyInput | null;
  heldFrom: OrderStage | null;
  holdReason: string | null;
}
