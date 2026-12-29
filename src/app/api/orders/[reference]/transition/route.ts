import { handleApiError, jsonError, jsonOk, readJsonObject } from "@/lib/api-response";
import {
  formatZodIssues,
  referenceSchema,
  transitionBodySchema,
} from "@/lib/validation";
import { transitionOrder } from "@/services/order.service";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  context: { params: Promise<{ reference: string }> }
) {
  try {
    const { reference: rawReference } = await context.params;
    const parsedReference = referenceSchema.safeParse(rawReference);

    if (!parsedReference.success) {
      return jsonError(
        400,
        "INVALID_REFERENCE",
        "Order reference format is invalid.",
        formatZodIssues(parsedReference.error)
      );
    }

    const body = await readJsonObject(request);
    const parsedBody = transitionBodySchema.safeParse(body);

    if (!parsedBody.success) {
      return jsonError(
        400,
        "INVALID_INPUT",
        "Request body contains invalid or unexpected fields.",
        formatZodIssues(parsedBody.error)
      );
    }

    const updatedOrder = await transitionOrder(parsedReference.data, parsedBody.data);
    return jsonOk(updatedOrder);
  } catch (error) {
    return handleApiError(error);
  }
}
