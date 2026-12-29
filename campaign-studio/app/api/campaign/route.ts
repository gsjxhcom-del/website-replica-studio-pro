import { RATE_LIMITS } from "@/lib/server/config";
import { errorResponse } from "@/lib/server/errors";
import { generateCampaign } from "@/lib/server/openai";
import { rateLimit, readJson } from "@/lib/server/request";
import { briefSchema } from "@/lib/shared/schema";

export const maxDuration = 120;

export async function POST(request: Request) {
  try {
    const brief = await readJson(request, briefSchema);
    rateLimit(request, "campaign", RATE_LIMITS.campaign);
    return Response.json(await generateCampaign(brief, request.signal));
  } catch (error) {
    return errorResponse(error);
  }
}
