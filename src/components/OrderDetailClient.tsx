"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { AuditHistoryList } from "@/components/AuditHistoryList";
import { RiskBadge, StageBadge } from "@/components/StatusBadge";
import { getNextStage } from "@/domain/transitions";
import type { HistoryAction } from "@/domain/types";
import type { OrderDetailDto } from "@/lib/api-types";
import {
  formatDisplayDate,
  readApiErrorMessage,
  SERVICE_LABELS,
  STAGE_LABELS,
} from "@/lib/labels";

interface OrderDetailClientProps {
  reference: string;
}

export function OrderDetailClient({ reference }: OrderDetailClientProps) {
  const [order, setOrder] = useState<OrderDetailDto | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [notFound, setNotFound] = useState<boolean>(false);

  const [actorName, setActorName] = useState<string>("");
  const [holdReason, setHoldReason] = useState<string>("");
  const [pendingAction, setPendingAction] = useState<HistoryAction | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [conflictNotice, setConflictNotice] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const fetchOrder = useCallback(
    async (signal?: AbortSignal): Promise<OrderDetailDto | null> => {
      setLoadError(null);
      setNotFound(false);

      try {
        const response = await fetch(
          `/api/orders/${encodeURIComponent(reference)}`,
          {
            method: "GET",
            cache: "no-store",
            signal,
          }
        );

        let payload: unknown = null;
        try {
          payload = await response.json();
        } catch {
          payload = null;
        }

        if (response.status === 404) {
          setNotFound(true);
          setOrder(null);
          return null;
        }

        if (!response.ok) {
          throw new Error(
            readApiErrorMessage(payload, "Could not load order details.")
          );
        }

        const detail = payload as OrderDetailDto;
        if (!detail || typeof detail.reference !== "string" || !Array.isArray(detail.history)) {
          throw new Error("Received an unexpected order detail response.");
        }

        setOrder(detail);
        return detail;
      } catch (err: unknown) {
        if (err instanceof DOMException && err.name === "AbortError") {
          return null;
        }
        setLoadError(
          err instanceof Error
            ? err.message
            : "Could not load order details. Please try again."
        );
        return null;
      }
    },
    [reference]
  );

  useEffect(() => {
    const controller = new AbortController();
    setIsLoading(true);
    void fetchOrder(controller.signal).finally(() => {
      if (!controller.signal.aborted) {
        setIsLoading(false);
      }
    });
    return () => {
      controller.abort();
    };
  }, [fetchOrder]);

  async function submitTransition(action: HistoryAction) {
    if (!order || pendingAction !== null) {
      return;
    }

    setActionError(null);
    setConflictNotice(null);
    setSuccessMessage(null);

    const trimmedActor = actorName.trim();
    if (!trimmedActor) {
      setActionError("Please enter your name before updating this order.");
      return;
    }

    if (action === "HOLD" && !holdReason.trim()) {
      setActionError("Please enter a reason before placing this order on hold.");
      return;
    }

    const body: Record<string, unknown> = {
      action,
      expectedVersion: order.version,
      actorName: trimmedActor,
    };

    if (action === "HOLD") {
      body.reason = holdReason.trim();
    }

    setPendingAction(action);

    try {
      const response = await fetch(
        `/api/orders/${encodeURIComponent(order.reference)}/transition`,
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          cache: "no-store",
          body: JSON.stringify(body),
        }
      );

      let payload: unknown = null;
      try {
        payload = await response.json();
      } catch {
        payload = null;
      }

      if (response.status === 409) {
        setConflictNotice(
          "This order changed since you loaded it. The latest state has been refreshed — please review it and retry your action deliberately."
        );
        await fetchOrder();
        return;
      }

      if (!response.ok) {
        setActionError(
          readApiErrorMessage(payload, "Could not update the order. Please try again.")
        );
        return;
      }

      await fetchOrder();
      if (action === "HOLD") {
        setHoldReason("");
        setSuccessMessage("Order placed on hold and recorded in history.");
      } else if (action === "RELEASE_HOLD") {
        setSuccessMessage("Hold released and order returned to its previous stage.");
      } else {
        setSuccessMessage("Order moved to the next stage and recorded in history.");
      }
    } catch {
      setActionError("Network error while updating the order. Please try again.");
    } finally {
      setPendingAction(null);
    }
  }

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Link
          href="/"
          className="inline-flex text-sm font-medium text-blue-700 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
        >
          ← Back to operations
        </Link>
        <div className="rounded-lg border border-slate-200 bg-white px-5 py-10 text-center text-sm text-slate-500">
          Loading order {reference}…
        </div>
      </div>
    );
  }

  if (notFound) {
    return (
      <div className="space-y-4">
        <Link
          href="/"
          className="inline-flex text-sm font-medium text-blue-700 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
        >
          ← Back to operations
        </Link>
        <div
          role="alert"
          className="rounded-lg border border-slate-200 bg-white px-5 py-10 text-center"
        >
          <h1 className="text-lg font-semibold text-slate-900">Order not found</h1>
          <p className="mt-1 text-sm text-slate-600">
            No order matches reference <span className="font-mono font-semibold">{reference}</span>.
          </p>
        </div>
      </div>
    );
  }

  if (loadError || !order) {
    return (
      <div className="space-y-4">
        <Link
          href="/"
          className="inline-flex text-sm font-medium text-blue-700 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
        >
          ← Back to operations
        </Link>
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-5 py-8 text-center"
        >
          <p className="text-sm font-medium text-red-800">
            {loadError ?? "Could not load order details."}
          </p>
          <button
            type="button"
            onClick={() => {
              setIsLoading(true);
              void fetchOrder().finally(() => setIsLoading(false));
            }}
            className="mt-3 rounded-md bg-blue-700 px-3.5 py-1.5 text-sm font-medium text-white hover:bg-blue-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  const nextStage = getNextStage(order.stage);
  const canAdvance = order.availableActions.includes("ADVANCE") && nextStage !== null;
  const canHold = order.availableActions.includes("HOLD");
  const canRelease = order.availableActions.includes("RELEASE_HOLD") && order.heldFrom !== null;
  const isDelivered = order.stage === "DELIVERED";

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <Link
            href="/"
            className="inline-flex text-xs font-medium text-blue-700 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
          >
            ← Back to operations dashboard
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-mono text-xl font-semibold text-slate-900">
              {order.reference}
            </h1>
            <StageBadge stage={order.stage} />
            <RiskBadge risk={order.riskStatus} />
          </div>
          <p className="text-sm text-slate-600">
            {order.customerName} · {SERVICE_LABELS[order.service]}
          </p>
        </div>

        <p className="text-xs text-slate-500">
          Version <span className="font-mono font-semibold text-slate-700">{order.version}</span>
        </p>
      </div>

      <section
        aria-label="Order summary"
        className="rounded-lg border border-slate-200 bg-white p-5"
      >
        <dl className="grid grid-cols-2 gap-x-6 gap-y-4 text-sm sm:grid-cols-3 lg:grid-cols-6">
          <div>
            <dt className="text-xs font-medium text-slate-500">Received on</dt>
            <dd className="mt-1 tabular-nums text-slate-900">
              {formatDisplayDate(order.receivedOn)}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-medium text-slate-500">Stage since</dt>
            <dd className="mt-1 tabular-nums text-slate-900">
              {formatDisplayDate(order.stageSince)}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-medium text-slate-500">SLA due date</dt>
            <dd className="mt-1 font-medium tabular-nums text-slate-900">
              {formatDisplayDate(order.dueDate)}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-medium text-slate-500">Needed by (customer)</dt>
            <dd className="mt-1 tabular-nums text-slate-900">
              {order.neededBy ? formatDisplayDate(order.neededBy) : "Not specified"}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-medium text-slate-500">Service</dt>
            <dd className="mt-1 text-slate-900">{SERVICE_LABELS[order.service]}</dd>
          </div>
          <div>
            <dt className="text-xs font-medium text-slate-500">Current stage</dt>
            <dd className="mt-1 text-slate-900">{STAGE_LABELS[order.stage]}</dd>
          </div>
        </dl>

        {order.stage === "ON_HOLD" ? (
          <div className="mt-4 rounded-md border border-dashed border-amber-500 bg-amber-50 px-4 py-3 text-sm text-amber-950">
            <p className="font-semibold">
              Order is currently on hold
              {order.heldFrom ? ` (paused from ${STAGE_LABELS[order.heldFrom]})` : ""}.
            </p>
            <p className="mt-1">
              Hold reason:{" "}
              {order.holdReasonMissing || order.holdReason === null ? (
                <span className="font-medium italic">
                  Not recorded (legacy sample data)
                </span>
              ) : (
                <span>{order.holdReason}</span>
              )}
            </p>
            <p className="mt-1 text-xs text-amber-900">
              SLA clock continues running while an order is on hold.
            </p>
          </div>
        ) : null}
      </section>

      <section
        aria-labelledby="order-actions-heading"
        className="rounded-lg border border-slate-200 bg-white p-5"
      >
        <h2
          id="order-actions-heading"
          className="text-base font-semibold text-slate-900"
        >
          Order actions
        </h2>

        {successMessage ? (
          <div
            role="status"
            className="mt-3 rounded-md border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-900"
          >
            {successMessage}
          </div>
        ) : null}

        {conflictNotice ? (
          <div
            role="alert"
            className="mt-3 rounded-md border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-sm text-amber-950"
          >
            {conflictNotice}
          </div>
        ) : null}

        {actionError ? (
          <div
            role="alert"
            className="mt-3 rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-900"
          >
            {actionError}
          </div>
        ) : null}

        {isDelivered ? (
          <div className="mt-3 rounded-md border border-slate-200 bg-slate-50 px-4 py-4 text-sm text-slate-700">
            This order has been delivered. It is in a terminal completed state and no further changes are permitted.
          </div>
        ) : order.availableActions.length === 0 ? (
          <div className="mt-3 rounded-md border border-slate-200 bg-slate-50 px-4 py-4 text-sm text-slate-700">
            No valid actions are currently available for this order.
          </div>
        ) : (
          <div className="mt-4 space-y-4">
            <div className="max-w-sm">
              <label
                htmlFor="operator-name"
                className="block text-xs font-medium text-slate-700"
              >
                Operator name <span className="text-red-700">*</span>
              </label>
              <input
                id="operator-name"
                type="text"
                value={actorName}
                onChange={(event) => setActorName(event.target.value)}
                maxLength={100}
                placeholder="e.g. Asha Menon"
                disabled={pendingAction !== null}
                className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 disabled:bg-slate-100"
              />
              <p className="mt-1 text-xs text-slate-500">
                Recorded in the audit history alongside the action.
              </p>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              {canAdvance ? (
                <div className="rounded-md border border-slate-200 p-4">
                  <h3 className="text-sm font-semibold text-slate-900">
                    Move to next stage
                  </h3>
                  <p className="mt-1 text-xs text-slate-600">
                    Advance from{" "}
                    <span className="font-medium text-slate-800">
                      {STAGE_LABELS[order.stage]}
                    </span>{" "}
                    to{" "}
                    <span className="font-medium text-slate-800">
                      {STAGE_LABELS[nextStage]}
                    </span>
                    .
                  </p>
                  <button
                    type="button"
                    onClick={() => void submitTransition("ADVANCE")}
                    disabled={pendingAction !== null}
                    className="mt-3 rounded-md bg-blue-700 px-3.5 py-2 text-sm font-medium text-white hover:bg-blue-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {pendingAction === "ADVANCE"
                      ? "Updating…"
                      : `Advance to ${STAGE_LABELS[nextStage]}`}
                  </button>
                </div>
              ) : null}

              {canHold ? (
                <div className="rounded-md border border-slate-200 p-4">
                  <h3 className="text-sm font-semibold text-slate-900">
                    Put order on hold
                  </h3>
                  <p className="mt-1 text-xs text-slate-600">
                    Pauses progress from{" "}
                    <span className="font-medium text-slate-800">
                      {STAGE_LABELS[order.stage]}
                    </span>
                    . A reason is required.
                  </p>
                  <div className="mt-3">
                    <label
                      htmlFor="hold-reason"
                      className="block text-xs font-medium text-slate-700"
                    >
                      Hold reason <span className="text-red-700">*</span>
                    </label>
                    <textarea
                      id="hold-reason"
                      rows={2}
                      value={holdReason}
                      onChange={(event) => setHoldReason(event.target.value)}
                      maxLength={500}
                      placeholder="Describe why this order is paused"
                      disabled={pendingAction !== null}
                      className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 disabled:bg-slate-100"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => void submitTransition("HOLD")}
                    disabled={pendingAction !== null}
                    className="mt-3 rounded-md border border-amber-600 bg-amber-50 px-3.5 py-2 text-sm font-medium text-amber-950 hover:bg-amber-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-600 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {pendingAction === "HOLD" ? "Placing on hold…" : "Place on hold"}
                  </button>
                </div>
              ) : null}

              {canRelease && order.heldFrom ? (
                <div className="rounded-md border border-slate-200 p-4">
                  <h3 className="text-sm font-semibold text-slate-900">
                    Release hold
                  </h3>
                  <p className="mt-1 text-xs text-slate-600">
                    Returns this order to{" "}
                    <span className="font-medium text-slate-800">
                      {STAGE_LABELS[order.heldFrom]}
                    </span>{" "}
                    and clears the active hold.
                  </p>
                  <button
                    type="button"
                    onClick={() => void submitTransition("RELEASE_HOLD")}
                    disabled={pendingAction !== null}
                    className="mt-3 rounded-md bg-blue-700 px-3.5 py-2 text-sm font-medium text-white hover:bg-blue-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {pendingAction === "RELEASE_HOLD"
                      ? "Releasing hold…"
                      : `Release hold to ${STAGE_LABELS[order.heldFrom]}`}
                  </button>
                </div>
              ) : null}
            </div>
          </div>
        )}
      </section>

      <AuditHistoryList history={order.history} />
    </div>
  );
}
