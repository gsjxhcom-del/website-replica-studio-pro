/**
 * The contract between browser and server. Safe to import from either side:
 * nothing here knows about OpenAI credentials, models or prompts.
 */
import { z } from "zod";

export const CHANNELS = [
  "Instagram",
  "TikTok",
  "Snapchat",
  "X",
  "LinkedIn",
  "YouTube",
  "Email",
  "WhatsApp",
  "Search ads",
  "Website",
  "Out-of-home",
] as const;

const text = (label: string, min: number, max: number) =>
  z
    .string()
    .trim()
    .min(min, min === 1 ? `Add ${label}.` : `Add a little more to ${label}.`)
    .max(max, `Keep ${label} under ${max} characters.`);

export const briefSchema = z.object({
  brief: text("the campaign brief", 10, 1500),
  audience: text("the target audience", 1, 500),
  product: text("the product details", 1, 1500),
  tone: text("a tone", 1, 120),
  channels: z.array(z.enum(CHANNELS)).min(1, "Choose at least one channel."),
});
export type Brief = z.infer<typeof briefSchema>;

export const IMAGE_FORMATS = ["square", "landscape", "portrait"] as const;
export type ImageFormat = (typeof IMAGE_FORMATS)[number];

/**
 * Also sent to the model as a strict JSON Schema, so keep every field required
 * and stay inside the subset Structured Outputs supports.
 */
export const campaignSchema = z.object({
  name: z.string().describe("Campaign name, 2 to 5 words"),
  concept: z.string().describe("The campaign idea in at most 60 words"),
  variants: z
    .array(
      z.object({
        angle: z.string().describe("What makes this variant different, 2 to 5 words"),
        headline: z.string().describe("At most 10 words"),
        body: z.string().describe("At most 45 words, ending with a call to action"),
      }),
    )
    .length(3),
  checklist: z
    .array(
      z.object({
        phase: z.enum(["Before launch", "Launch day", "After launch"]),
        task: z.string().describe("One concrete action, starting with a verb"),
      }),
    )
    .min(6)
    .max(12),
  imagePrompts: z
    .array(
      z.object({
        title: z.string().describe("Short label for the shot, 2 to 5 words"),
        prompt: z.string().describe("Complete, self-contained image prompt"),
        altText: z.string().describe("What the finished image shows, one sentence"),
        format: z.enum(IMAGE_FORMATS),
      }),
    )
    .length(3),
});
export type Campaign = z.infer<typeof campaignSchema>;

export const imageRequestSchema = z.object({
  prompt: text("an image prompt", 10, 4000),
  format: z.enum(IMAGE_FORMATS),
});
export type ImageRequest = z.infer<typeof imageRequestSchema>;

export type ApiError = {
  error: { code: string; message: string; retryable: boolean };
};
