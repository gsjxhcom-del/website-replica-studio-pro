import "server-only";
import type { ImageFormat } from "@/lib/shared/schema";

/**
 * Every model and image setting in one place. Environment variables win, so a
 * deployment can change models without a code change.
 * Current model list: https://developers.openai.com/api/docs/models
 */
const env = (name: string, fallback: string) => process.env[name]?.trim() || fallback;

function oneOf<const T extends readonly string[]>(name: string, allowed: T, fallback: T[number]): T[number] {
  const value = env(name, fallback);
  if (!allowed.includes(value)) {
    throw new Error(`${name} must be one of: ${allowed.join(", ")}`);
  }
  return value;
}

export function textSettings() {
  return {
    model: env("OPENAI_TEXT_MODEL", "gpt-6.2-sol"),
    // GPT-6.2 models reject "none"; "low" is the fastest setting they accept.
    effort: oneOf("OPENAI_TEXT_EFFORT", ["low", "medium", "high"], "medium"),
    // Includes reasoning tokens, so leave headroom above the visible answer.
    maxOutputTokens: 8000,
    timeoutMs: 110_000,
  };
}

export function imageSettings() {
  return {
    // The Responses API needs a text model to call the image tool.
    hostModel: env("OPENAI_IMAGE_HOST_MODEL", textSettings().model),
    model: env("OPENAI_IMAGE_MODEL", "gpt-image-2.6-flare"),
    quality: oneOf(
      "OPENAI_IMAGE_QUALITY",
      ["low", "medium", "high", "xhigh", "max", "auto"],
      "medium",
    ),
    outputFormat: "webp" as const,
    outputCompression: 85,
    timeoutMs: 280_000,
  };
}

export const IMAGE_SIZES: Record<ImageFormat, string> = {
  square: "1024x1024",
  landscape: "1536x1024",
  portrait: "1024x1536",
};

/** Requests allowed per client address, per window, per server instance. */
export const RATE_LIMITS = {
  campaign: { max: 10, windowMs: 10 * 60_000 },
  image: { max: 40, windowMs: 10 * 60_000 },
};
