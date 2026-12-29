import type { NextRequest } from "next/server";
import { handleApiError, jsonError, jsonOk } from "@/lib/api-response";
import { formatZodIssues, ordersQuerySchema } from "@/lib/validation";
import { listOrders } from "@/services/order.service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const rawStage = searchParams.get("stage");
    const rawRisk = searchParams.get("risk");

    const parsed = ordersQuerySchema.safeParse({
      stage: rawStage === null ? undefined : rawStage,
      risk: rawRisk === null ? undefined : rawRisk,
    });

    if (!parsed.success) {
      return jsonError(
        400,
        "INVALID_QUERY",
        "One or more filter parameters are invalid.",
        formatZodIssues(parsed.error)
      );
    }

    const result = await listOrders(parsed.data);
    return jsonOk(result);
  } catch (error) {
    return handleApiError(error);
  }
}
