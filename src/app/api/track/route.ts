import { handleApiError, jsonError, jsonOk, readJsonObject } from "@/lib/api-response";
import { formatZodIssues, trackBodySchema } from "@/lib/validation";
import { trackOrder } from "@/services/tracking.service";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const body = await readJsonObject(request);
    const parsedBody = trackBodySchema.safeParse(body);

    if (!parsedBody.success) {
      return jsonError(
        400,
        "INVALID_INPUT",
        "Please provide a valid order reference and email address.",
        formatZodIssues(parsedBody.error)
      );
    }

    const tracking = await trackOrder(parsedBody.data.reference, parsedBody.data.email);
    return jsonOk(tracking);
  } catch (error) {
    return handleApiError(error);
  }
}
