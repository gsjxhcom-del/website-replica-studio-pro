/**
 * Local stand-in for POST /v1/responses, for tests and UI work without spending
 * credits. It checks the request shape this app relies on, but it is not proof
 * that the real API accepts a model name or setting.
 *
 * Trigger words in the brief or image prompt: MOCK_REFUSE, MOCK_TRUNCATE,
 * MOCK_FAIL, MOCK_QUOTA.
 */
import { createServer } from "node:http";
import { pathToFileURL } from "node:url";
import { deflateSync, crc32 } from "node:zlib";

const campaign = {
  name: "Just Add Tap",
  concept:
    "Going refillable usually sounds like homework. We show it as the laziest thing you will do all day: drop a tablet, run the tap, done. The campaign treats doing almost nothing as an achievement.",
  variants: [
    { angle: "Celebrate the laziness", headline: "The least you can do. Literally.", body: "Drop in a tablet. Add tap water. That is the whole routine. Order the Tide Pool starter kit and take the rest of the day off." },
    { angle: "The object itself", headline: "One bottle. It lives here now.", body: "A glass bottle worth leaving out, and three tablets to keep it full. Choose unscented, cedar or citrus. Get your starter kit." },
    { angle: "End the under-sink pile", headline: "Your cupboard called. It wants its space back.", body: "Three tablets take up less room than a set of keys. Swap the plastic pile for a Tide Pool starter kit." },
  ],
  checklist: [
    { phase: "Before launch", task: "Confirm starter kit price and delivery areas for all three cities" },
    { phase: "Before launch", task: "Book out-of-home sites near grocery stores" },
    { phase: "Before launch", task: "Set up order tracking links for each channel" },
    { phase: "Launch day", task: "Send the launch email to the existing list" },
    { phase: "Launch day", task: "Publish the first Instagram post and pin it" },
    { phase: "After launch", task: "Compare starter kit orders by city and channel" },
    { phase: "After launch", task: "Move budget to the strongest copy variant" },
  ],
  imagePrompts: [
    { title: "Tablet drop", prompt: "A soap tablet mid-fall above a clear glass bottle on a pale tiled sink, hard morning light, crisp shadow, clean space on the left, product photography.", altText: "A soap tablet falling into a glass bottle beside a tiled sink.", format: "square" },
    { title: "Nothing left to do", prompt: "A person asleep on a sofa seen from behind, glass soap bottle on the table in front, late afternoon light, wide composition with open wall above, photograph.", altText: "Someone napping on a sofa with a glass soap bottle nearby.", format: "landscape" },
    { title: "Street poster shot", prompt: "A single glass bottle standing on wet concrete, low angle, overcast light, large empty sky above for copy, muted green and grey palette, photograph.", altText: "A glass bottle on wet concrete under a grey sky.", format: "portrait" },
  ],
};

/** A flat-colour PNG. The app asks for WebP; browsers sniff image bytes, so this still renders. */
function png(size, [r, g, b]) {
  const [w, h] = size.split("x").map((n) => Number(n) / 4);
  const row = Buffer.alloc(1 + w * 3);
  for (let x = 0; x < w; x++) row.set([r, g, b], 1 + x * 3);
  const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type), data]);
    const out = Buffer.alloc(body.length + 8);
    out.writeUInt32BE(data.length, 0);
    body.copy(out, 4);
    out.writeUInt32BE(crc32(body), body.length + 4);
    return out;
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(w, 0);
  header.writeUInt32BE(h, 4);
  header.set([8, 2, 0, 0, 0], 8);
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(Buffer.concat(Array(h).fill(row)))),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

const message = (part) => ({ id: "msg_mock", type: "message", role: "assistant", status: "completed", content: [part] });
const text = (value) => message({ type: "output_text", text: value, annotations: [] });

export function createMock({ delay = () => 0 } = {}) {
  const requests = [];
  const server = createServer(async (req, res) => {
    let raw = "";
    for await (const chunk of req) raw += chunk;
    const reply = (status, body) => {
      res.writeHead(status, { "Content-Type": "application/json", "x-request-id": "req_mock" });
      res.end(JSON.stringify(body));
    };
    const fail = (status, code, note) => reply(status, { error: { message: note, type: "mock", code, param: null } });
    if (req.method !== "POST" || req.url !== "/v1/responses") return fail(404, "not_found", "Only POST /v1/responses");

    const body = JSON.parse(raw);
    requests.push(body);
    const tool = body.tools?.find((item) => item.type === "image_generation");
    await new Promise((resolve) => setTimeout(resolve, delay(Boolean(tool), requests.length)));

    const has = (word) => String(body.input).includes(word);
    const done = (output, extra) =>
      reply(200, { id: "resp_mock", object: "response", created_at: 0, model: body.model, status: "completed", error: null, incomplete_details: null, output, ...extra });

    if (has("MOCK_QUOTA")) return fail(429, "insufficient_quota", "secret provider detail");
    if (has("MOCK_FAIL")) return fail(400, "bad_request", "secret provider detail");
    if (has("MOCK_REFUSE")) return done([message({ type: "refusal", refusal: "No." })]);
    if (has("MOCK_TRUNCATE")) {
      return done([text('{"name": "Cut o')], { status: "incomplete", incomplete_details: { reason: "max_output_tokens" } });
    }
    if (tool) {
      const colour = { "1024x1024": [122, 158, 143], "1536x1024": [214, 176, 122], "1024x1536": [96, 118, 132] }[tool.size];
      return done([{ id: "ig_mock", type: "image_generation_call", status: "completed", result: png(tool.size, colour).toString("base64") }]);
    }
    if (body.text?.format?.type !== "json_schema" || !body.text.format.strict) {
      return fail(400, "bad_request", "Expected a strict json_schema text format");
    }
    return done([text(JSON.stringify(campaign))]);
  });
  return { server, requests };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const { server } = createMock({ delay: (image) => (image ? 1500 + Math.random() * 2500 : 1500) });
  server.listen(4010, "127.0.0.1", () => console.log("Mock Responses API on http://127.0.0.1:4010/v1"));
}
