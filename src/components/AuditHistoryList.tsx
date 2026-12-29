import type { OrderHistoryDto } from "@/lib/api-types";
import { ACTION_LABELS, formatAuditTimestamp, STAGE_LABELS } from "@/lib/labels";

interface AuditHistoryListProps {
  history: OrderHistoryDto[];
}

export function AuditHistoryList({ history }: AuditHistoryListProps) {
  return (
    <section
      aria-labelledby="audit-history-heading"
      className="rounded-lg border border-slate-200 bg-white p-5"
    >
      <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
        <h2
          id="audit-history-heading"
          className="text-base font-semibold text-slate-900"
        >
          Order history
        </h2>
        <p className="text-xs text-slate-500">
          Timestamps show actual recorded time (UTC), separate from the simulated business date.
        </p>
      </div>

      {history.length === 0 ? (
        <div className="mt-4 rounded-md border border-slate-200 bg-slate-50 px-4 py-5 text-sm text-slate-600">
          No changes have been recorded in PaperTrail yet for this order. Imported sample orders start with an empty audit history.
        </div>
      ) : (
        <ol className="mt-4 divide-y divide-slate-200">
          {history.map((entry) => (
            <li key={entry.id} className="py-3 first:pt-0 last:pb-0">
              <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between">
                <div className="space-y-1">
                  <p className="text-sm font-medium text-slate-900">
                    {ACTION_LABELS[entry.action]}:{" "}
                    <span className="font-normal text-slate-700">
                      {STAGE_LABELS[entry.fromStage]} → {STAGE_LABELS[entry.toStage]}
                    </span>
                  </p>
                  <p className="text-xs text-slate-600">
                    By <span className="font-medium text-slate-800">{entry.actorName}</span>
                  </p>
                  {entry.reason ? (
                    <p className="rounded border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-700">
                      Reason: {entry.reason}
                    </p>
                  ) : null}
                </div>
                <time
                  dateTime={entry.createdAt}
                  className="shrink-0 text-xs tabular-nums text-slate-500"
                >
                  {formatAuditTimestamp(entry.createdAt)}
                </time>
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
