/** The browser's only way to generate anything: this app's own API routes. */
import type { ApiError, Brief, Campaign, ImageRequest } from "@/lib/shared/schema";

export type Failure = ApiError["error"];

export class RequestError extends Error {
  constructor(readonly failure: Failure) {
    super(failure.message);
  }
}

async function post(path: string, body: unknown, signal: AbortSignal) {
  const response = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal,
  });
  if (response.ok) return response;
  // A proxy or host timeout may answer with HTML instead of our error shape.
  const payload = (await response.json().catch(() => null)) as ApiError | null;
  throw new RequestError(
    payload?.error ?? {
      code: "unavailable",
      message: "The server did not finish this request. Try again.",
      retryable: true,
    },
  );
}

export async function requestCampaign(brief: Brief, signal: AbortSignal): Promise<Campaign> {
  return (await post("/api/campaign", brief, signal)).json();
}

export async function requestImage(input: ImageRequest, signal: AbortSignal): Promise<Blob> {
  return (await post("/api/image", input, signal)).blob();
}

export function toFailure(error: unknown): Failure {
  if (error instanceof RequestError) return error.failure;
  return {
    code: "offline",
    message: "Could not reach the server. Check your connection and try again.",
    retryable: true,
  };
}
