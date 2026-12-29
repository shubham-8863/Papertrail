"use client";

import Link from "next/link";
import { RiskBadge, StageBadge } from "@/components/StatusBadge";
import type { WorkQueueOrderDto, WorkQueueResultDto } from "@/lib/api-types";
import { formatDisplayDate } from "@/lib/labels";

interface WorkQueueProps {
  workQueue: WorkQueueResultDto | null;
  isLoading: boolean;
}

function WorkQueueRows({
  orders,
  showRank,
  emptyMessage,
}: {
  orders: readonly WorkQueueOrderDto[];
  showRank: boolean;
  emptyMessage: string;
}) {
  if (orders.length === 0) {
    return (
      <p className="px-4 py-6 text-sm text-slate-500">{emptyMessage}</p>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[860px] border-collapse text-left text-sm">
        <thead>
          <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
            {showRank ? (
              <th scope="col" className="w-16 px-4 py-2.5">
                Rank
              </th>
            ) : null}
            <th scope="col" className="px-4 py-2.5">
              Reference
            </th>
            <th scope="col" className="px-4 py-2.5">
              Stage
            </th>
            <th scope="col" className="px-4 py-2.5">
              SLA status
            </th>
            <th scope="col" className="px-4 py-2.5">
              Effective deadline
            </th>
            <th scope="col" className="px-4 py-2.5">
              Why prioritized / status
            </th>
            <th scope="col" className="px-4 py-2.5">
              Next action
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-200">
          {orders.map((order) => (
            <tr
              key={order.reference}
              className={
                order.stage === "ON_HOLD"
                  ? "bg-amber-50/40 hover:bg-amber-50/70"
                  : "hover:bg-slate-50"
              }
            >
              {showRank ? (
                <td className="whitespace-nowrap px-4 py-2.5 font-mono text-xs font-semibold tabular-nums text-slate-700">
                  #{order.rank}
                </td>
              ) : null}
              <td className="whitespace-nowrap px-4 py-2.5 font-mono text-xs font-semibold">
                <Link
                  href={`/orders/${encodeURIComponent(order.reference)}`}
                  className="rounded text-blue-700 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-1"
                >
                  {order.reference}
                </Link>
              </td>
              <td className="px-4 py-2.5">
                <div className="flex flex-col items-start gap-1">
                  <StageBadge stage={order.stage} />
                  {order.holdReasonMissing ? (
                    <span
                      role="status"
                      className="inline-flex items-center rounded border border-amber-300 bg-amber-100 px-1.5 py-0.5 text-[11px] font-medium text-amber-950"
                    >
                      Missing hold reason
                    </span>
                  ) : null}
                </div>
              </td>
              <td className="px-4 py-2.5">
                <RiskBadge risk={order.riskStatus} />
              </td>
              <td className="whitespace-nowrap px-4 py-2.5 tabular-nums text-slate-800">
                <div>{formatDisplayDate(order.effectiveDeadline)}</div>
                {order.effectiveDeadline !== order.dueDate ? (
                  <div className="text-[11px] text-slate-500">
                    SLA: {formatDisplayDate(order.dueDate)}
                  </div>
                ) : null}
              </td>
              <td className="px-4 py-2.5 text-slate-700">
                <div>{order.explanation}</div>
                {order.stage === "ON_HOLD" && order.holdReason ? (
                  <div className="mt-0.5 text-xs text-amber-900">
                    Hold reason: {order.holdReason}
                  </div>
                ) : null}
              </td>
              <td className="whitespace-nowrap px-4 py-2.5 font-medium text-slate-900">
                {order.suggestedNextAction}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function WorkQueue({ workQueue, isLoading }: WorkQueueProps) {
  return (
    <section
      aria-label="Today's work queue"
      className="space-y-4 rounded-lg border border-slate-200 bg-white"
    >
      <div className="flex flex-col gap-2 border-b border-slate-200 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Today&apos;s work queue
          </h2>
          <p className="text-xs text-slate-600">
            Unfiltered daily recommendations ranked by effective deadline, SLA due
            date, stage age, and reference.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 font-medium tabular-nums text-slate-800">
            Capacity:{" "}
            {workQueue
              ? `${workQueue.recommended.length} / ${workQueue.dailyCapacity}`
              : "—"}
          </span>
          <span className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 font-medium tabular-nums text-slate-800">
            Remaining actionable:{" "}
            {workQueue ? workQueue.actionableRemaining : "—"}
          </span>
        </div>
      </div>

      {isLoading && !workQueue ? (
        <p className="px-4 py-8 text-center text-sm text-slate-500">
          Loading work queue…
        </p>
      ) : !workQueue ? (
        <p className="px-4 py-8 text-center text-sm text-slate-500">
          Work queue unavailable.
        </p>
      ) : (
        <div className="space-y-4 pb-4">
          <div>
            <div className="px-4 pb-2">
              <h3 className="text-sm font-semibold text-slate-800">
                Recommended actionable orders
              </h3>
            </div>
            <WorkQueueRows
              orders={workQueue.recommended}
              showRank
              emptyMessage="No actionable orders in today's queue."
            />
          </div>

          <div className="border-t border-slate-200 pt-3">
            <div className="flex items-center justify-between px-4 pb-2">
              <h3 className="text-sm font-semibold text-amber-950">
                Blocked orders (on hold)
              </h3>
              <span className="text-xs font-medium tabular-nums text-amber-900">
                {workQueue.blocked.length}
              </span>
            </div>
            <WorkQueueRows
              orders={workQueue.blocked}
              showRank={false}
              emptyMessage="No orders are currently on hold."
            />
          </div>
        </div>
      )}
    </section>
  );
}