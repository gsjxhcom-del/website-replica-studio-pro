import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { campaignToMarkdown } from "@/lib/client/markdown";
import { type ApiError, type Campaign, campaignSchema } from "@/lib/shared/schema";
import { createMock } from "../scripts/mock-openai.mjs";

const mock = createMock();
const brief = {
  brief: "Launch a refillable soap in three cities",
  audience: "Renters",
  product: "Glass bottle and tablets",
  tone: "Dry",
  channels: ["Email"],
};

let address = 0;
/** Each call gets its own client address, so tests never share a rate limit. */
async function call(route: "campaign" | "image", body: unknown, headers: Record<string, string> = {}) {
  const { POST } = await import(`../app/api/${route}/route.ts`);
  return (await POST(
    new Request("http://app.test/api", {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": `10.0.0.${++address}`, ...headers },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  )) as Response;
}
const codeOf = async (response: Response) => ((await response.json()) as ApiError).error.code;

beforeAll(async () => {
  await new Promise<void>((resolve) => mock.server.listen(0, "127.0.0.1", resolve));
  vi.stubEnv("OPENAI_BASE_URL", `http://127.0.0.1:${(mock.server.address() as AddressInfo).port}/v1`);
  vi.spyOn(console, "error").mockImplementation(() => {});
});
beforeEach(() => {
  vi.stubEnv("OPENAI_API_KEY", "sk-test");
  mock.requests.length = 0;
});
afterAll(() => mock.server.close());

describe("campaign route", () => {
  it("returns a campaign that satisfies the shared contract", async () => {
    const response = await call("campaign", brief);
    expect(response.status).toBe(200);
    const campaign = campaignSchema.parse(await response.json()) as Campaign;
    expect(campaign.variants).toHaveLength(3);
    expect(campaignToMarkdown(campaign)).toContain("- [ ] ");
  });

  it("sends a strict schema with every property required, and does not store it", async () => {
    await call("campaign", brief);
    const [request] = mock.requests;
    expect(request).toMatchObject({ store: false, text: { format: { type: "json_schema", strict: true } } });
    const check = (node: any) => {
      if (node?.type === "object") {
        expect(node.additionalProperties).toBe(false);
        expect([...node.required].sort()).toEqual(Object.keys(node.properties).sort());
        Object.values(node.properties).forEach(check);
      }
      if (node?.items) check(node.items);
    };
    check(request.text.format.schema);
  });

  it.each([
    ["an empty channel list", { ...brief, channels: [] }],
    ["an unknown channel", { ...brief, channels: ["Fax"] }],
    ["a blank brief", { ...brief, brief: "   " }],
    ["malformed JSON", "{"],
  ])("rejects %s without calling OpenAI", async (_name, body) => {
    const response = await call("campaign", body);
    expect(response.status).toBe(400);
    expect(mock.requests).toHaveLength(0);
  });

  it("rejects non-JSON posts", async () => {
    expect((await call("campaign", brief, { "content-type": "text/plain" })).status).toBe(415);
  });

  it.each([
    ["MOCK_REFUSE", 422, "content_blocked"],
    ["MOCK_TRUNCATE", 502, "bad_output"],
    ["MOCK_QUOTA", 503, "no_quota"],
    ["MOCK_FAIL", 502, "provider_error"],
  ])("maps %s to a safe error", async (word, status, code) => {
    const response = await call("campaign", { ...brief, product: word });
    const body = await response.clone().text();
    expect(response.status).toBe(status);
    expect(await codeOf(response)).toBe(code);
    expect(body).not.toContain("secret provider detail");
  });

  it("explains a missing key", async () => {
    vi.stubEnv("OPENAI_API_KEY", "");
    const response = await call("campaign", brief);
    expect(response.status).toBe(503);
    expect(await codeOf(response)).toBe("missing_key");
  });

  it("limits repeated requests from one address", async () => {
    const headers = { "x-forwarded-for": "192.0.2.1" };
    for (let i = 0; i < 10; i++) expect((await call("campaign", brief, headers)).status).toBe(200);
    expect((await call("campaign", brief, headers)).status).toBe(429);
  });
});

describe("image route", () => {
  const prompt = "A glass bottle on wet concrete";

  it("forces the image tool and returns bytes", async () => {
    const response = await call("image", { prompt, format: "portrait" });
    expect(response.headers.get("content-type")).toBe("image/webp");
    expect((await response.arrayBuffer()).byteLength).toBeGreaterThan(100);
    expect(mock.requests[0]).toMatchObject({
      tool_choice: { type: "image_generation" },
      tools: [{ type: "image_generation", size: "1024x1536", output_format: "webp" }],
    });
  });

  it("lets the environment change models and quality", async () => {
    vi.stubEnv("OPENAI_IMAGE_MODEL", "some-image-model");
    vi.stubEnv("OPENAI_IMAGE_QUALITY", "low");
    await call("image", { prompt, format: "square" });
    expect(mock.requests[0].tools[0]).toMatchObject({ model: "some-image-model", quality: "low" });
  });

  it("reports a refused image", async () => {
    const response = await call("image", { prompt: `${prompt} MOCK_REFUSE`, format: "square" });
    expect(await codeOf(response)).toBe("content_blocked");
  });
});
