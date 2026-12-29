import { NextResponse } from "next/server";

export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    details?: Record<string, string[]>;
  };
}

export class ServiceError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = "ServiceError";
    this.status = status;
    this.code = code;
  }
}

export function jsonOk<T>(data: T, status = 200): NextResponse<T> {
  return NextResponse.json(data, {
    status,
    headers: {
      "Cache-Control": "no-store",
    },
  });
}

export function jsonError(
  status: number,
  code: string,
  message: string,
  details?: Record<string, string[]>
): NextResponse<ApiErrorBody> {
  const errorPayload: ApiErrorBody["error"] = details
    ? { code, message, details }
    : { code, message };

  return NextResponse.json(
    { error: errorPayload },
    {
      status,
      headers: {
        "Cache-Control": "no-store",
      },
    }
  );
}

export async function readJsonObject(request: Request): Promise<Record<string, unknown>> {
  let parsed: unknown;
  try {
    parsed = await request.json();
  } catch {
    throw new ServiceError(400, "INVALID_JSON", "Request body must be valid JSON.");
  }

  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    throw new ServiceError(400, "INVALID_JSON", "Request body must be a JSON object.");
  }

  return parsed as Record<string, unknown>;
}

export function handleApiError(error: unknown): NextResponse<ApiErrorBody> {
  if (error instanceof ServiceError) {
    return jsonError(error.status, error.code, error.message);
  }

  // Log only a generic marker without request payloads, emails, or DB credentials.
  console.error("Unhandled API error:", error instanceof Error ? error.name : "UnknownError");
  return jsonError(500, "INTERNAL_ERROR", "An unexpected server error occurred.");
}
