import "server-only";
import OpenAI from "openai";
import { zodTextFormat } from "openai/helpers/zod";
import { type Brief, type Campaign, campaignSchema, type ImageRequest } from "@/lib/shared/schema";
import { IMAGE_SIZES, imageSettings, textSettings } from "./config";
import { AppError, blocked } from "./errors";
import { CAMPAIGN_INSTRUCTIONS, campaignInput, IMAGE_INSTRUCTIONS } from "./prompts";

let client: OpenAI | undefined;

function getClient() {
  if (!process.env.OPENAI_API_KEY?.trim()) {
    throw new AppError(503, "missing_key", "The server has no OPENAI_API_KEY. Add it to .env.local, then restart.");
  }
  return (client ??= new OpenAI({ maxRetries: 1 }));
}

const badOutput = () =>
  new AppError(502, "bad_output", "The model returned an incomplete campaign. Try again.", true);

const wasRefused = (response: OpenAI.Responses.Response) =>
  response.incomplete_details?.reason === "content_filter" ||
  response.output.some(
    (item) => item.type === "message" && item.content.some((part) => part.type === "refusal"),
  );

export async function generateCampaign(brief: Brief, signal: AbortSignal): Promise<Campaign> {
  const settings = textSettings();
  const response = await getClient().responses.create(
    {
      model: settings.model,
      reasoning: { effort: settings.effort },
      max_output_tokens: settings.maxOutputTokens,
      instructions: CAMPAIGN_INSTRUCTIONS,
      input: campaignInput(brief),
      text: { format: zodTextFormat(campaignSchema, "campaign") },
      store: false,
    },
    { signal, timeout: settings.timeoutMs },
  );

  // Check for refusals and truncation before parsing: neither yields valid JSON.
  if (wasRefused(response)) throw blocked();
  if (response.status !== "completed") throw badOutput();
  try {
    return campaignSchema.parse(JSON.parse(response.output_text));
  } catch {
    throw badOutput();
  }
}

export async function generateImage({ prompt, format }: ImageRequest, signal: AbortSignal) {
  const settings = imageSettings();
  const response = await getClient().responses.create(
    {
      model: settings.hostModel,
      reasoning: { effort: "low" },
      instructions: IMAGE_INSTRUCTIONS,
      input: prompt,
      tools: [
        {
          type: "image_generation",
          action: "generate",
          model: settings.model,
          size: IMAGE_SIZES[format],
          quality: settings.quality,
          output_format: settings.outputFormat,
          output_compression: settings.outputCompression,
        },
      ],
      tool_choice: { type: "image_generation" },
      store: false,
    },
    { signal, timeout: settings.timeoutMs },
  );

  const call = response.output.find((item) => item.type === "image_generation_call");
  if (!call?.result) {
    if (wasRefused(response) || call?.error?.code === "moderation_blocked") throw blocked();
    throw new AppError(502, "no_image", "No image came back for this prompt. Try again.", true);
  }
  return { bytes: Buffer.from(call.result, "base64"), contentType: `image/${settings.outputFormat}` };
}
