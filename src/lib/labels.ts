import type {
  HistoryAction,
  OrderStage,
  RiskStatus,
  ServiceType,
} from "@/domain/types";

export const SERVICE_LABELS: Record<ServiceType, string> = {
  POLICE_CERT: "Police certificate",
  APOSTILLE: "Apostille",
  FINGERPRINT: "Fingerprinting",
};

export const STAGE_LABELS: Record<OrderStage, string> = {
  RECEIVED: "Received",
  DOCS_CHECKED: "Documents checked",
  SUBMITTED: "Submitted",
  ISSUED: "Issued",
  DELIVERED: "Delivered",
  ON_HOLD: "On hold",
};

export const RISK_LABELS: Record<RiskStatus, string> = {
  LATE: "Late",
  AT_RISK: "At risk",
  ON_TRACK: "On track",
  DELIVERED: "Delivered",
};

export const ACTION_LABELS: Record<HistoryAction, string> = {
  ADVANCE: "Advanced stage",
  HOLD: "Placed on hold",
  RELEASE_HOLD: "Released from hold",
};

export const STAGE_FILTER_OPTIONS: readonly OrderStage[] = [
  "RECEIVED",
  "DOCS_CHECKED",
  "SUBMITTED",
  "ISSUED",
  "ON_HOLD",
  "DELIVERED",
];

export const RISK_FILTER_OPTIONS: readonly RiskStatus[] = [
  "LATE",
  "AT_RISK",
  "ON_TRACK",
  "DELIVERED",
];

const SHORT_MONTHS = [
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

/**
 * Formats a YYYY-MM-DD calendar date in UTC (e.g., "11 Jan 2027") so display
 * never shifts across local timezones.
 */
export function formatDisplayDate(isoDateOnly: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDateOnly);
  if (!match) {
    return isoDateOnly;
  }

  const year = Number(match[1]);
  const monthIndex = Number(match[2]) - 1;
  const day = Number(match[3]);
  const monthName = SHORT_MONTHS[monthIndex];

  if (!monthName || day < 1 || day > 31) {
    return isoDateOnly;
  }

  return `${day} ${monthName} ${year}`;
}

/**
 * Formats an actual wall-clock ISO timestamp in UTC with an explicit UTC label
 * to distinguish audit timestamps from the simulated business reference date.
 */
export function formatAuditTimestamp(isoTimestamp: string): string {
  const date = new Date(isoTimestamp);
  if (Number.isNaN(date.getTime())) {
    return isoTimestamp;
  }

  const day = date.getUTCDate();
  const month = SHORT_MONTHS[date.getUTCMonth()];
  const year = date.getUTCFullYear();
  const hours = String(date.getUTCHours()).padStart(2, "0");
  const minutes = String(date.getUTCMinutes()).padStart(2, "0");
  const seconds = String(date.getUTCSeconds()).padStart(2, "0");

  return `${day} ${month} ${year}, ${hours}:${minutes}:${seconds} UTC`;
}

/**
 * Builds the /api/orders query string from independent optional filters.
 */
export function buildOrdersQueryString(
  stage: OrderStage | "ALL",
  risk: RiskStatus | "ALL"
): string {
  const params = new URLSearchParams();
  if (stage !== "ALL") {
    params.set("stage", stage);
  }
  if (risk !== "ALL") {
    params.set("risk", risk);
  }
  const qs = params.toString();
  return qs ? `?${qs}` : "";
}

/**
 * Extracts a safe user-facing error message from an API error payload.
 */
export function readApiErrorMessage(payload: unknown, fallback: string): string {
  if (
    typeof payload === "object" &&
    payload !== null &&
    "error" in payload &&
    typeof (payload as { error?: unknown }).error === "object" &&
    (payload as { error: unknown }).error !== null
  ) {
    const err = (payload as { error: { message?: unknown; details?: unknown } }).error;
    if (typeof err.message === "string" && err.message.trim().length > 0) {
      return err.message;
    }
  }

  return fallback;
}
