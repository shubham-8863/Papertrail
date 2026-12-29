"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { RiskBadge, StageBadge } from "@/components/StatusBadge";
import { WorkQueue } from "@/components/WorkQueue";
import type { OrderStage, RiskStatus } from "@/domain/types";
import type {
  OrderCountsDto,
  OrderListResultDto,
  OrderSummaryDto,
  WorkQueueResultDto,
} from "@/lib/api-types";
import {
  buildOrdersQueryString,
  formatDisplayDate,
  readApiErrorMessage,
  RISK_FILTER_OPTIONS,
  RISK_LABELS,
  SERVICE_LABELS,
  STAGE_FILTER_OPTIONS,
  STAGE_LABELS,
} from "@/lib/labels";

interface MetricTileProps {
  label: string;
  value: number;
  tone?: "default" | "danger" | "warning" | "hold";
  isLoading: boolean;
}

function MetricTile({ label, value, tone = "default", isLoading }: MetricTileProps) {
  const valueTone =
    tone === "danger"
      ? "text-red-700"
      : tone === "warning"
        ? "text-amber-800"
        : tone === "hold"
          ? "text-amber-900"
          : "text-slate-900";

  return (
    <div className="rounded-lg border border-slate-200 bg-white px-4 py-3">
      <p className="text-xs font-medium text-slate-600">{label}</p>
      <p className={`mt-1 text-2xl font-semibold tabular-nums ${valueTone}`}>
        {isLoading ? "—" : value}
      </p>
    </div>
  );
}

export function OperationsDashboard() {
  const [stageFilter, setStageFilter] = useState<OrderStage | "ALL">("ALL");
  const [riskFilter, setRiskFilter] = useState<RiskStatus | "ALL">("ALL");
  const [orders, setOrders] = useState<OrderSummaryDto[]>([]);
  const [overallCounts, setOverallCounts] = useState<OrderCountsDto | null>(null);
  const [workQueue, setWorkQueue] = useState<WorkQueueResultDto | null>(null);
  const [filteredCount, setFilteredCount] = useState<number>(0);
  const [referenceDate, setReferenceDate] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState<number>(0);

  const hasActiveFilter = stageFilter !== "ALL" || riskFilter !== "ALL";

  const fetchOrders = useCallback(
    async (signal: AbortSignal) => {
      setIsLoading(true);
      setError(null);

      try {
        const query = buildOrdersQueryString(stageFilter, riskFilter);
        const response = await fetch(`/api/orders${query}`, {
          method: "GET",
          cache: "no-store",
          signal,
        });

        let payload: unknown = null;
        try {
          payload = await response.json();
        } catch {
          payload = null;
        }

        if (!response.ok) {
          throw new Error(
            readApiErrorMessage(payload, "Could not load orders. Please try again.")
          );
        }

        const data = payload as OrderListResultDto;
        if (!data || !Array.isArray(data.orders) || !data.overallCounts) {
          throw new Error("Received an unexpected response while loading orders.");
        }

        setOrders(data.orders);
        setOverallCounts(data.overallCounts);
        setWorkQueue(data.workQueue ?? null);
        setFilteredCount(data.filteredCount);
        setReferenceDate(data.referenceDate);
      } catch (err: unknown) {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        setError(
          err instanceof Error
            ? err.message
            : "Could not load orders. Please check your connection and try again."
        );
      } finally {
        if (!signal.aborted) {
          setIsLoading(false);
        }
      }
    },
    [stageFilter, riskFilter]
  );

  useEffect(() => {
    const controller = new AbortController();
    void fetchOrders(controller.signal);
    return () => {
      controller.abort();
    };
  }, [fetchOrders, reloadToken]);

  function handleResetFilters() {
    setStageFilter("ALL");
    setRiskFilter("ALL");
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">
            Operations dashboard
          </h1>
          <p className="mt-0.5 text-sm text-slate-600">
            Monitor active document orders, SLA due dates, and holds.
          </p>
        </div>

        <div className="inline-flex items-center gap-2 self-start rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-700 sm:self-auto">
          <span className="font-medium text-slate-500">Simulated business date:</span>
          <span className="font-semibold tabular-nums text-slate-900">
            {referenceDate ? formatDisplayDate(referenceDate) : "Loading…"}
          </span>
        </div>
      </div>

      <section aria-label="Overall order metrics" className="space-y-2">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <MetricTile
            label="Open orders"
            value={overallCounts?.open ?? 0}
            isLoading={overallCounts === null}
          />
          <MetricTile
            label="Late"
            value={overallCounts?.late ?? 0}
            tone="danger"
            isLoading={overallCounts === null}
          />
          <MetricTile
            label="At risk"
            value={overallCounts?.atRisk ?? 0}
            tone="warning"
            isLoading={overallCounts === null}
          />
          <MetricTile
            label="On hold"
            value={overallCounts?.onHold ?? 0}
            tone="hold"
            isLoading={overallCounts === null}
          />
        </div>

        {overallCounts ? (
          <p className="text-xs text-slate-600">
            Global totals:{" "}
            <span className="font-medium tabular-nums text-slate-900">
              {overallCounts.total}
            </span>{" "}
            total ·{" "}
            <span className="font-medium tabular-nums text-slate-900">
              {overallCounts.onTrack}
            </span>{" "}
            on track ·{" "}
            <span className="font-medium tabular-nums text-slate-900">
              {overallCounts.delivered}
            </span>{" "}
            delivered.{" "}
            <span className="text-slate-500">
              (On-hold orders overlap with SLA risk statuses.)
            </span>
          </p>
        ) : null}
      </section>

      <WorkQueue
        workQueue={workQueue}
        isLoading={isLoading && workQueue === null}
      />

      <section
        aria-label="Order filters and list"
        className="rounded-lg border border-slate-200 bg-white"
      >
        <div className="flex flex-col gap-3 border-b border-slate-200 px-4 py-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex flex-wrap items-end gap-3">
            <div className="min-w-[160px]">
              <label
                htmlFor="stage-filter"
                className="block text-xs font-medium text-slate-700"
              >
                Stage
              </label>
              <select
                id="stage-filter"
                value={stageFilter}
                onChange={(event) =>
                  setStageFilter(event.target.value as OrderStage | "ALL")
                }
                className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              >
                <option value="ALL">All stages</option>
                {STAGE_FILTER_OPTIONS.map((stage) => (
                  <option key={stage} value={stage}>
                    {STAGE_LABELS[stage]}
                  </option>
                ))}
              </select>
            </div>

            <div className="min-w-[150px]">
              <label
                htmlFor="risk-filter"
                className="block text-xs font-medium text-slate-700"
              >
                SLA status
              </label>
              <select
                id="risk-filter"
                value={riskFilter}
                onChange={(event) =>
                  setRiskFilter(event.target.value as RiskStatus | "ALL")
                }
                className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              >
                <option value="ALL">All statuses</option>
                {RISK_FILTER_OPTIONS.map((risk) => (
                  <option key={risk} value={risk}>
                    {RISK_LABELS[risk]}
                  </option>
                ))}
              </select>
            </div>

            {hasActiveFilter ? (
              <button
                type="button"
                onClick={handleResetFilters}
                className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
              >
                Reset filters
              </button>
            ) : null}
          </div>

          <p className="text-xs text-slate-600" aria-live="polite">
            {isLoading && overallCounts === null ? (
              "Loading orders…"
            ) : (
              <>
                Showing{" "}
                <span className="font-semibold tabular-nums text-slate-900">
                  {filteredCount}
                </span>
                {overallCounts ? (
                  <>
                    {" "}
                    of{" "}
                    <span className="font-semibold tabular-nums text-slate-900">
                      {overallCounts.total}
                    </span>
                  </>
                ) : null}{" "}
                orders
                {hasActiveFilter ? " (filtered)" : ""}
              </>
            )}
          </p>
        </div>

        {error ? (
          <div className="px-4 py-8 text-center" role="alert">
            <p className="text-sm font-medium text-red-800">{error}</p>
            <button
              type="button"
              onClick={() => setReloadToken((token) => token + 1)}
              className="mt-3 rounded-md bg-blue-700 px-3.5 py-1.5 text-sm font-medium text-white hover:bg-blue-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
            >
              Retry
            </button>
          </div>
        ) : isLoading && orders.length === 0 ? (
          <div className="px-4 py-10 text-center text-sm text-slate-500">
            Loading orders from database…
          </div>
        ) : orders.length === 0 ? (
          <div className="px-4 py-10 text-center">
            <p className="text-sm font-medium text-slate-800">
              No orders match the selected filters.
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Stage and SLA status filters are combined using AND matching.
            </p>
            {hasActiveFilter ? (
              <button
                type="button"
                onClick={handleResetFilters}
                className="mt-3 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
              >
                Clear filters
              </button>
            ) : null}
          </div>
        ) : (
          <div
            className={`overflow-x-auto transition-opacity ${
              isLoading ? "opacity-60" : "opacity-100"
            }`}
          >
            <table className="w-full min-w-[780px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                  <th scope="col" className="px-4 py-2.5">
                    Reference
                  </th>
                  <th scope="col" className="px-4 py-2.5">
                    Customer
                  </th>
                  <th scope="col" className="px-4 py-2.5">
                    Service
                  </th>
                  <th scope="col" className="px-4 py-2.5">
                    Stage
                  </th>
                  <th scope="col" className="px-4 py-2.5">
                    SLA due date
                  </th>
                  <th scope="col" className="px-4 py-2.5">
                    SLA status
                  </th>
                  <th scope="col" className="px-4 py-2.5">
                    Needed by
                  </th>
                  <th scope="col" className="px-4 py-2.5 text-right">
                    Details
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {orders.map((order) => (
                  <tr
                    key={order.reference}
                    className={`hover:bg-slate-50 ${
                      order.stage === "ON_HOLD" ? "bg-amber-50/30" : ""
                    }`}
                  >
                    <td className="whitespace-nowrap px-4 py-2.5 font-mono text-xs font-semibold text-slate-900">
                      <Link
                        href={`/orders/${encodeURIComponent(order.reference)}`}
                        className="rounded text-blue-700 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-1"
                      >
                        {order.reference}
                      </Link>
                    </td>
                    <td className="px-4 py-2.5 text-slate-900">
                      {order.customerName}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-slate-700">
                      {SERVICE_LABELS[order.service]}
                    </td>
                    <td className="px-4 py-2.5">
                      <div className="flex flex-col items-start gap-1">
                        <StageBadge stage={order.stage} />
                        {order.holdReasonMissing ? (
                          <span className="text-[11px] font-medium text-amber-900">
                            Hold reason not recorded
                          </span>
                        ) : null}
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 tabular-nums text-slate-800">
                      {formatDisplayDate(order.dueDate)}
                    </td>
                    <td className="px-4 py-2.5">
                      <RiskBadge risk={order.riskStatus} />
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 tabular-nums text-slate-600">
                      {order.neededBy ? formatDisplayDate(order.neededBy) : "—"}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-right">
                      <Link
                        href={`/orders/${encodeURIComponent(order.reference)}`}
                        className="inline-flex items-center rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-1"
                      >
                        Open
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
