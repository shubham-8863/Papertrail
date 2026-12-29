import { handleApiError, jsonError, jsonOk } from "@/lib/api-response";
import { formatZodIssues, referenceSchema } from "@/lib/validation";
import { getOrderByReference } from "@/services/order.service";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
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

    const order = await getOrderByReference(parsedReference.data);
    return jsonOk(order);
  } catch (error) {
    return handleApiError(error);
  }
}
