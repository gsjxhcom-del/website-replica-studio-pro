import "server-only";
import type { z } from "zod";
import { AppError } from "./errors";

const MAX_BODY_CHARS = 20_000;
const hits = new Map<string, { count: number; resetAt: number }>();

/**
 * Best-effort throttle held in this process's memory. It slows accidental
 * loops; it does not replace authentication or a shared store in production.
 */
export function rateLimit(request: Request, name: string, limit: { max: number; windowMs: number }) {
  const now = Date.now();
  for (const [key, entry] of hits) if (entry.resetAt <= now) hits.delete(key);

  const address = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const key = `${name}:${address}`;
  const entry = hits.get(key) ?? { count: 0, resetAt: now + limit.windowMs };
  entry.count += 1;
  hits.set(key, entry);
  if (entry.count > limit.max) {
    const minutes = Math.ceil((entry.resetAt - now) / 60_000);
    throw new AppError(429, "rate_limited", `You have reached the limit for now. Try again in ${minutes} min.`);
  }
}

export async function readJson<S extends z.ZodType>(request: Request, schema: S): Promise<z.output<S>> {
  // Requiring JSON forces a CORS preflight, so other sites cannot post here.
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) {
    throw new AppError(415, "invalid_request", "Send the request as JSON.");
  }
  const raw = await request.text();
  if (raw.length > MAX_BODY_CHARS) throw new AppError(413, "too_large", "The request is too long.");

  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    throw new AppError(400, "invalid_request", "The request was not valid JSON.");
  }
  const parsed = schema.safeParse(json);
  if (!parsed.success) {
    throw new AppError(400, "invalid_request", parsed.error.issues[0]?.message ?? "Check the form and try again.");
  }
  return parsed.data;
}
