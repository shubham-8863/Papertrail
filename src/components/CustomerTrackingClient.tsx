"use client";

import { useState, type FormEvent } from "react";
import type { CustomerTrackingDto } from "@/lib/api-types";
import { formatDisplayDate, readApiErrorMessage } from "@/lib/labels";

export function CustomerTrackingClient() {
  const [reference, setReference] = useState<string>("");
  const [email, setEmail] = useState<string>("");
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [tracking, setTracking] = useState<CustomerTrackingDto | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    // Always clear previous tracking results immediately so a failed lookup
    // can never leave another order's details visible.
    setTracking(null);
    setError(null);

    const trimmedRef = reference.trim();
    const trimmedEmail = email.trim();
    if (!trimmedRef || !trimmedEmail) {
      setError("Please enter both your order reference and email address.");
      return;
    }

    setIsLoading(true);
    try {
      const response = await fetch("/api/track", {
        method: "POST",
        headers: { "content-type": "application/json" },
        cache: "no-store",
        body: JSON.stringify({
          reference: trimmedRef,
          email: trimmedEmail,
        }),
      });

      let payload: unknown = null;
      try {
        payload = await response.json();
      } catch {
        payload = null;
      }

      if (!response.ok) {
        setError(
          readApiErrorMessage(
            payload,
            "We could not find an order matching that reference and email address."
          )
        );
        return;
      }

      const data = payload as CustomerTrackingDto;
      if (!data || typeof data.reference !== "string" || !data.progress) {
        setError("Received an unexpected response while checking your order.");
        return;
      }

      setTracking(data);
    } catch {
      setError("Unable to check order status right now. Please try again.");
    } finally {
      setIsLoading(false);
    }
  }

  const isDelivered =
    tracking !== null &&
    !tracking.progress.isOnHold &&
    tracking.progress.steps.length > 0 &&
    tracking.progress.steps.every((step) => step.completed);

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-slate-900">
          Track your order
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Enter your order reference and the email address used when you placed your order.
        </p>
      </div>

      <form
        onSubmit={(event) => void handleSubmit(event)}
        noValidate
        className="rounded-lg border border-slate-200 bg-white p-5"
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="track-reference"
              className="block text-xs font-medium text-slate-700"
            >
              Order reference
            </label>
            <input
              id="track-reference"
              name="reference"
              type="text"
              autoComplete="off"
              value={reference}
              onChange={(event) => setReference(event.target.value)}
              placeholder="e.g. PT-1001"
              disabled={isLoading}
              className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 disabled:bg-slate-100"
            />
          </div>

          <div>
            <label
              htmlFor="track-email"
              className="block text-xs font-medium text-slate-700"
            >
              Email address
            </label>
            <input
              id="track-email"
              name="email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="you@example.com"
              disabled={isLoading}
              className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 disabled:bg-slate-100"
            />
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <button
            type="submit"
            disabled={isLoading}
            className="rounded-md bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isLoading ? "Checking status…" : "Track order"}
          </button>
          <p className="text-xs text-slate-500">
            Your email address is not included in the page URL.
          </p>
        </div>

        {error ? (
          <div
            role="alert"
            className="mt-4 rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-900"
          >
            {error}
          </div>
        ) : null}
      </form>

      {tracking ? (
        <section
          aria-live="polite"
          aria-label="Order tracking status"
          className="rounded-lg border border-slate-200 bg-white p-5 space-y-5"
        >
          <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <p className="font-mono text-xs font-semibold text-slate-500">
                {tracking.reference}
              </p>
              <h2 className="mt-0.5 text-lg font-semibold text-slate-900">
                {tracking.statusLabel}
              </h2>
              <p className="text-sm text-slate-600">{tracking.serviceLabel}</p>
            </div>

            {tracking.progress.isOnHold ? (
              <span className="inline-flex self-start rounded border border-dashed border-amber-500 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-950">
                On hold
              </span>
            ) : isDelivered ? (
              <span className="inline-flex self-start rounded border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800">
                Completed
              </span>
            ) : (
              <span className="inline-flex self-start rounded border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-800">
                Step {tracking.progress.currentStep} of {tracking.progress.totalSteps}
              </span>
            )}
          </div>

          <p
            className={`rounded-md border px-3.5 py-3 text-sm ${
              tracking.progress.isOnHold
                ? "border-amber-300 bg-amber-50 text-amber-950"
                : isDelivered
                  ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                  : "border-slate-200 bg-slate-50 text-slate-800"
            }`}
          >
            {tracking.statusDescription}
          </p>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Progress
            </h3>
            <ol className="mt-3 space-y-2.5">
              {tracking.progress.steps.map((step, index) => {
                const isPausedCurrent = step.current && tracking.progress.isOnHold;
                return (
                  <li key={step.label} className="flex items-center gap-3 text-sm">
                    <span
                      aria-hidden="true"
                      className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-xs font-semibold ${
                        step.completed
                          ? "border-emerald-600 bg-emerald-600 text-white"
                          : isPausedCurrent
                            ? "border-amber-500 bg-amber-100 text-amber-950"
                            : step.current
                              ? "border-blue-700 bg-blue-700 text-white"
                              : "border-slate-300 bg-white text-slate-500"
                      }`}
                    >
                      {step.completed ? "✓" : index + 1}
                    </span>
                    <span
                      className={
                        step.completed
                          ? "font-medium text-slate-800"
                          : isPausedCurrent
                            ? "font-semibold text-amber-950"
                            : step.current
                              ? "font-semibold text-slate-900"
                              : "text-slate-500"
                      }
                    >
                      {step.label}
                      {isPausedCurrent ? " (on hold)" : ""}
                      {step.current && !tracking.progress.isOnHold ? " (current)" : ""}
                    </span>
                  </li>
                );
              })}
            </ol>
          </div>

          <div className="border-t border-slate-200 pt-4">
            {tracking.estimatedTargetDate !== null ? (
              <>
                <p className="text-xs font-medium text-slate-500">
                  Estimated service target date
                </p>
                <p className="mt-0.5 text-base font-semibold tabular-nums text-slate-900">
                  {formatDisplayDate(tracking.estimatedTargetDate)}
                </p>
                <p className="mt-1 text-xs text-slate-500">{tracking.targetDateNote}</p>
              </>
            ) : (
              <>
                <p className="text-xs font-medium text-slate-500">
                  {isDelivered ? "Completion status" : "Estimated service target date"}
                </p>
                <p className="mt-0.5 text-sm font-medium text-slate-900">
                  {tracking.targetDateNote}
                </p>
              </>
            )}
          </div>
        </section>
      ) : null}
    </div>
  );
}
