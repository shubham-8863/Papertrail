import { z } from "zod";
import type { HistoryAction, OrderStage, RiskStatus } from "@/domain/types";

const ORDER_STAGE_VALUES = [
  "RECEIVED",
  "DOCS_CHECKED",
  "SUBMITTED",
  "ISSUED",
  "DELIVERED",
  "ON_HOLD",
] as const satisfies readonly OrderStage[];

const RISK_STATUS_VALUES = [
  "LATE",
  "AT_RISK",
  "ON_TRACK",
  "DELIVERED",
] as const satisfies readonly RiskStatus[];

const HISTORY_ACTION_VALUES = [
  "ADVANCE",
  "HOLD",
  "RELEASE_HOLD",
] as const satisfies readonly HistoryAction[];

export function normalizeReference(value: string): string {
  return value.trim().toUpperCase();
}

export function normalizeEmail(value: string): string {
  return value.trim().toLowerCase();
}

export const referenceSchema = z
  .string()
  .transform(normalizeReference)
  .pipe(
    z
      .string()
      .min(1, "Order reference is required.")
      .max(40, "Order reference is too long.")
      .regex(/^[A-Z0-9-]+$/, "Order reference contains invalid characters.")
  );

export const emailSchema = z
  .string()
  .transform(normalizeEmail)
  .pipe(
    z
      .string()
      .min(1, "Email address is required.")
      .max(254, "Email address is too long.")
      .email("Please enter a valid email address.")
  );

export const ordersQuerySchema = z
  .object({
    stage: z.enum(ORDER_STAGE_VALUES).optional(),
    risk: z.enum(RISK_STATUS_VALUES).optional(),
  })
  .strict();

const CONTROL_OR_FORMAT_CHAR_PATTERN = /[\p{Cc}\p{Cf}]/u;

export const transitionBodySchema = z
  .object({
    action: z.enum(HISTORY_ACTION_VALUES),
    expectedVersion: z
      .number()
      .int("expectedVersion must be an integer.")
      .min(0, "expectedVersion must be a non-negative integer."),
    actorName: z
      .string()
      .max(100, "Actor name must be 100 characters or fewer.")
      .refine(
        (value) => !CONTROL_OR_FORMAT_CHAR_PATTERN.test(value),
        "Actor name contains invalid control or formatting characters."
      ),
    reason: z
      .string()
      .max(500, "Hold reason must be 500 characters or fewer.")
      .refine(
        (value) => !value.includes("\u0000"),
        "Hold reason contains invalid null characters."
      )
      .optional(),
    targetStage: z.enum(ORDER_STAGE_VALUES).optional(),
  })
  .strict();

export type TransitionBodyInput = z.infer<typeof transitionBodySchema>;

export const trackBodySchema = z
  .object({
    reference: referenceSchema,
    email: emailSchema,
  })
  .strict();

export type TrackBodyInput = z.infer<typeof trackBodySchema>;

export function formatZodIssues(error: z.ZodError): Record<string, string[]> {
  const details: Record<string, string[]> = {};

  for (const issue of error.issues) {
    const key = issue.path.length > 0 ? issue.path.join(".") : "body";
    if (!details[key]) {
      details[key] = [];
    }
    details[key].push(issue.message);
  }

  return details;
}
