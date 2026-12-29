import "server-only";
import OpenAI from "openai";
import type { ApiError } from "@/lib/shared/schema";

/** An error whose message is written for the person using the app. */
export class AppError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly retryable = false,
  ) {
    super(message);
  }
}

export const blocked = () =>
  new AppError(422, "content_blocked", "This request was declined by the model's safety checks. Reword it and try again.");

/** Translate provider failures without leaking provider messages to the browser. */
function toAppError(error: unknown): AppError {
  if (error instanceof AppError) return error;
  if (error instanceof OpenAI.APIConnectionTimeoutError) {
    return new AppError(504, "timeout", "This took too long to finish. Try again.", true);
  }
  if (error instanceof OpenAI.APIConnectionError) {
    return new AppError(502, "unreachable", "The server could not reach OpenAI. Try again in a moment.", true);
  }
  if (error instanceof OpenAI.APIError) {
    if (error.code === "moderation_blocked" || error.code === "content_policy_violation") return blocked();
    if (error.status === 401 || error.status === 403) {
      return new AppError(503, "not_authorized", "OpenAI rejected the server's credentials. Check OPENAI_API_KEY and its model access.");
    }
    if (error.status === 404) {
      return new AppError(503, "model_unavailable", "The configured model is not available to this API key. Check the model settings.");
    }
    if (error.code === "insufficient_quota") {
      return new AppError(503, "no_quota", "The OpenAI account is out of quota. Check its billing settings.");
    }
    if (error.status === 429) {
      return new AppError(429, "busy", "OpenAI is rate limiting this app. Wait a minute, then try again.", true);
    }
    return new AppError(502, "provider_error", "OpenAI could not complete this request. Try again.", true);
  }
  return new AppError(500, "internal", "Something went wrong on the server. Try again.", true);
}

export function errorResponse(error: unknown): Response {
  const app = toAppError(error);
  if (app.status >= 500) {
    // Request IDs are what OpenAI support asks for. Briefs and prompts are not logged.
    const requestId = error instanceof OpenAI.APIError ? error.requestID : undefined;
    console.error(`[${app.code}]`, error instanceof Error ? error.message : error, requestId ?? "");
  }
  const body: ApiError = { error: { code: app.code, message: app.message, retryable: app.retryable } };
  return Response.json(body, { status: app.status });
}
