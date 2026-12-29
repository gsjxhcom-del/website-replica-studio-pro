import { RATE_LIMITS } from "@/lib/server/config";
import { errorResponse } from "@/lib/server/errors";
import { generateImage } from "@/lib/server/openai";
import { rateLimit, readJson } from "@/lib/server/request";
import { imageRequestSchema } from "@/lib/shared/schema";

export const maxDuration = 300;

/** One image per request, returned as raw bytes, so each can load, fail and retry alone. */
export async function POST(request: Request) {
  try {
    const input = await readJson(request, imageRequestSchema);
    rateLimit(request, "image", RATE_LIMITS.image);
    const image = await generateImage(input, request.signal);
    return new Response(new Uint8Array(image.bytes), {
      headers: { "Content-Type": image.contentType, "Cache-Control": "no-store" },
    });
  } catch (error) {
    return errorResponse(error);
  }
}
