import { createFileRoute } from "@tanstack/react-router";
import {
  MAX_BODY_BYTES,
  PROVIDER_LIMITS,
  buildPrompt,
  parseDataUrl,
  outputSize,
  validateRequest,
  type TryOnConfig,
  type TryOnProvider,
  type TryOnRequest,
} from "@/lib/tryOn";

/**
 * AI try-on. The shopper's photo and the look's cut-out PNGs come in as data: URLs, go straight to the
 * AI service and the picture goes back. Nothing is written to Supabase or kept here.
 *
 * Provider: Gemini when the GEMINI_API_KEY secret is set (paid tier: Google does not train on it),
 * otherwise Cloudflare Workers AI through the AI binding (free daily allowance on the account).
 * TRYON_PROVIDER=gemini|workers-ai|off forces one.
 */

type AiBinding = { run: (model: string, input: unknown) => Promise<unknown> };

async function aiBinding(): Promise<AiBinding | undefined> {
  const fromGlobal = (globalThis as { __env__?: { AI?: AiBinding } }).__env__?.AI;
  if (fromGlobal) return fromGlobal;
  try {
    const name = "cloudflare:workers";
    const mod = (await import(/* @vite-ignore */ name)) as { env?: { AI?: AiBinding } };
    return mod.env?.AI;
  } catch {
    return undefined;
  }
}

async function chooseProvider(): Promise<TryOnProvider | null> {
  const forced = process.env["TRYON_PROVIDER"];
  if (forced === "off") return null;
  if (forced === "gemini") return process.env["GEMINI_API_KEY"] ? "gemini" : null;
  if (forced === "workers-ai") return (await aiBinding()) ? "workers-ai" : null;
  if (process.env["GEMINI_API_KEY"]) return "gemini";
  if (await aiBinding()) return "workers-ai";
  return null;
}

// A light brake per server instance so one visitor can't burn the daily allowance.
// It is not shared between instances: before launch also add a Cloudflare rate-limiting rule on /api/try-on.
const recent = new Map<string, number[]>();
const WINDOW_MS = 10 * 60 * 1000;
const PER_WINDOW = 5;
function allowed(ip: string): boolean {
  const now = Date.now();
  const times = (recent.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  if (times.length >= PER_WINDOW) {
    recent.set(ip, times);
    return false;
  }
  times.push(now);
  recent.set(ip, times);
  if (recent.size > 5000) recent.clear();
  return true;
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });

async function runGemini(req: TryOnRequest): Promise<string> {
  const model = process.env["GEMINI_IMAGE_MODEL"] || "gemini-2.5-flash-image";
  const images = [req.person, ...req.items.map((item) => item.image)].map((url) => parseDataUrl(url)!);
  const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-goog-api-key": process.env["GEMINI_API_KEY"]! },
    body: JSON.stringify({
      contents: [
        {
          role: "user",
          parts: [
            { text: buildPrompt(req.items, 1, req.subject) },
            ...images.map((image) => ({ inline_data: { mime_type: image.mime, data: image.base64 } })),
          ],
        },
      ],
      generationConfig: { responseModalities: ["IMAGE"] },
    }),
  });
  if (!response.ok) throw new Error(`gemini ${response.status}: ${(await response.text()).slice(0, 300)}`);
  const data = (await response.json()) as {
    candidates?: { content?: { parts?: { inlineData?: { mimeType?: string; data?: string }; inline_data?: { mime_type?: string; data?: string } }[] } }[];
  };
  for (const part of data.candidates?.[0]?.content?.parts ?? []) {
    const inline = part.inlineData ?? (part.inline_data ? { mimeType: part.inline_data.mime_type, data: part.inline_data.data } : undefined);
    if (inline?.data) return `data:${inline.mimeType || "image/png"};base64,${inline.data}`;
  }
  throw new Error("gemini: no image in the answer");
}

function toBlob(url: string): Blob {
  const { mime, base64 } = parseDataUrl(url)!;
  const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  return new Blob([bytes], { type: mime });
}

async function runWorkersAi(req: TryOnRequest): Promise<string> {
  const ai = (await aiBinding())!;
  const model = process.env["WORKERS_AI_TRYON_MODEL"] || "@cf/black-forest-labs/flux-2-klein-4b";
  const form = new FormData();
  form.append("prompt", buildPrompt(req.items, 0, req.subject));
  form.append("input_image_0", toBlob(req.person));
  req.items.forEach((item, i) => form.append(`input_image_${i + 1}`, toBlob(item.image)));
  const size = outputSize(req.aspect);
  form.append("width", String(size.width));
  form.append("height", String(size.height));
  // FormData has to go through a Request to get its multipart body and boundary.
  const formRequest = new Request("http://form.local", { method: "POST", body: form });
  const result = (await ai.run(model, {
    multipart: { body: formRequest.body, contentType: formRequest.headers.get("content-type") || "multipart/form-data" },
  })) as { image?: string };
  if (!result?.image) throw new Error("workers-ai: no image in the answer");
  return result.image.startsWith("data:") ? result.image : `data:image/png;base64,${result.image}`;
}

export const Route = createFileRoute("/api/try-on")({
  server: {
    handlers: {
      GET: async () => {
        const provider = await chooseProvider();
        const limits = provider ? PROVIDER_LIMITS[provider] : { maxSide: 0, maxItems: 0 };
        const config: TryOnConfig = { enabled: Boolean(provider), provider, ...limits };
        return json(config);
      },
      POST: async ({ request }) => {
        const provider = await chooseProvider();
        if (!provider) return json({ error: "disabled" }, 503);
        const length = Number(request.headers.get("content-length") || 0);
        if (length > MAX_BODY_BYTES) return json({ error: "too_big" }, 413);
        const ip = request.headers.get("cf-connecting-ip") || "unknown";
        if (!allowed(ip)) return json({ error: "rate_limited" }, 429);
        const text = await request.text();
        if (text.length > MAX_BODY_BYTES) return json({ error: "too_big" }, 413);
        let body: unknown;
        try {
          body = JSON.parse(text);
        } catch {
          return json({ error: "bad_body" }, 400);
        }
        const checked = validateRequest(body, PROVIDER_LIMITS[provider].maxItems);
        if (!checked.ok) return json({ error: checked.error }, 400);
        try {
          const image = provider === "gemini" ? await runGemini(checked.value) : await runWorkersAi(checked.value);
          return json({ image, provider });
        } catch (error) {
          // Log the reason only, never the images.
          console.error("try-on failed", provider, error instanceof Error ? error.message : error);
          return json({ error: "ai_failed" }, 502);
        }
      },
    },
  },
});
