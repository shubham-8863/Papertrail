import type { OrderStage, RiskStatus } from "@/domain/types";
import { RISK_LABELS, STAGE_LABELS } from "@/lib/labels";

const RISK_STYLES: Record<RiskStatus, string> = {
  LATE: "border-red-200 bg-red-50 text-red-800",
  AT_RISK: "border-amber-200 bg-amber-50 text-amber-900",
  ON_TRACK: "border-emerald-200 bg-emerald-50 text-emerald-800",
  DELIVERED: "border-slate-200 bg-slate-100 text-slate-700",
};

const RISK_DOT_STYLES: Record<RiskStatus, string> = {
  LATE: "bg-red-600",
  AT_RISK: "bg-amber-500",
  ON_TRACK: "bg-emerald-600",
  DELIVERED: "bg-slate-500",
};

export function RiskBadge({ risk }: { risk: RiskStatus }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2 py-0.5 text-xs font-medium ${RISK_STYLES[risk]}`}
    >
      <span
        aria-hidden="true"
        className={`h-1.5 w-1.5 rounded-full ${RISK_DOT_STYLES[risk]}`}
      />
      {RISK_LABELS[risk]}
    </span>
  );
}

export function StageBadge({ stage }: { stage: OrderStage }) {
  if (stage === "ON_HOLD") {
    return (
      <span className="inline-flex items-center whitespace-nowrap rounded border border-dashed border-amber-500 bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-950">
        {STAGE_LABELS[stage]}
      </span>
    );
  }

  if (stage === "DELIVERED") {
    return (
      <span className="inline-flex items-center whitespace-nowrap rounded border border-slate-300 bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
        {STAGE_LABELS[stage]}
      </span>
    );
  }

  return (
    <span className="inline-flex items-center whitespace-nowrap rounded border border-slate-200 bg-white px-2 py-0.5 text-xs font-medium text-slate-800">
      {STAGE_LABELS[stage]}
    </span>
  );
}
