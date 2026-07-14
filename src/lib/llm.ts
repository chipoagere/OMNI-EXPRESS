// ============================================================
// OMNI EXPRESS — OpenRouter (OpenAI-compatible) LLM client.
// Configure in .env.local:
//   LLM_BASE_URL=https://openrouter.ai/api/v1
//   LLM_MODEL=meta-llama/llama-3.3-70b-instruct:free
//   LLM_API_KEY=<your OpenRouter key>
// When no key is set the AI layer degrades to a deterministic engine.
// ============================================================

function localBase(url: string): boolean {
  return /localhost|127\.0\.0\.1/.test(url);
}

export function llmConfigured(): boolean {
  const base = process.env.LLM_BASE_URL;
  if (!base) return false;
  return Boolean(process.env.LLM_API_KEY) || localBase(base);
}

export function activeModel(): string {
  return (process.env.LLM_MODEL || "meta-llama/llama-3.3-70b-instruct:free")
    .split(",")[0]
    .trim();
}

export interface CompleteOptions {
  system: string;
  user: string;
  maxTokens?: number;
  temperature?: number;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function complete({
  system,
  user,
  maxTokens = 700,
  temperature = 0.3,
}: CompleteOptions): Promise<string> {
  const baseUrl = process.env.LLM_BASE_URL!.replace(/\/$/, "");
  const apiKey = process.env.LLM_API_KEY || "not-needed";

  // LLM_MODEL may be a comma-separated fallback chain; OpenRouter routes to the
  // first available model, which keeps flaky free tiers usable.
  const models = (process.env.LLM_MODEL || "meta-llama/llama-3.3-70b-instruct:free")
    .split(",")
    .map((m) => m.trim())
    .filter(Boolean)
    .slice(0, 3);

  const body = JSON.stringify({
    model: models[0],
    ...(models.length > 1 ? { models } : {}),
    max_tokens: maxTokens,
    temperature,
    messages: [
      { role: "system", content: system },
      { role: "user", content: user },
    ],
  });

  const RETRYABLE = new Set([429, 502, 503]);
  let lastDetail = "";
  for (let attempt = 0; attempt < 3; attempt++) {
    if (attempt > 0) await sleep(1000 * attempt);
    const res = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
        "HTTP-Referer": process.env.LLM_SITE_URL || "http://localhost:3000",
        "X-Title": "OMNI EXPRESS",
      },
      body,
    });

    if (res.ok) {
      const data = (await res.json()) as {
        choices?: { message?: { content?: string } }[];
      };
      return data.choices?.[0]?.message?.content ?? "";
    }

    lastDetail = (await res.text().catch(() => "")).slice(0, 300);
    if (!RETRYABLE.has(res.status)) {
      throw new Error(`LLM request failed (${res.status}): ${lastDetail}`);
    }
  }

  throw new Error(`LLM busy after retries: ${lastDetail}`);
}

export function visionModel(): string {
  return (
    process.env.LLM_VISION_MODEL || "meta-llama/llama-3.2-90b-vision-instruct:free"
  )
    .split(",")[0]
    .trim();
}

/** Single-turn vision completion: a text prompt plus one image (data URL). */
export async function completeVision({
  system,
  user,
  imageDataUrl,
  maxTokens = 600,
}: {
  system: string;
  user: string;
  imageDataUrl: string;
  maxTokens?: number;
}): Promise<string> {
  const baseUrl = process.env.LLM_BASE_URL!.replace(/\/$/, "");
  const apiKey = process.env.LLM_API_KEY || "not-needed";

  const body = JSON.stringify({
    model: visionModel(),
    max_tokens: maxTokens,
    temperature: 0.1,
    messages: [
      { role: "system", content: system },
      {
        role: "user",
        content: [
          { type: "text", text: user },
          { type: "image_url", image_url: { url: imageDataUrl } },
        ],
      },
    ],
  });

  const RETRYABLE = new Set([429, 502, 503]);
  let lastDetail = "";
  for (let attempt = 0; attempt < 3; attempt++) {
    if (attempt > 0) await sleep(1000 * attempt);
    const res = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
        "HTTP-Referer": process.env.LLM_SITE_URL || "http://localhost:3000",
        "X-Title": "OMNI EXPRESS",
      },
      body,
    });
    if (res.ok) {
      const data = (await res.json()) as {
        choices?: { message?: { content?: string } }[];
      };
      return data.choices?.[0]?.message?.content ?? "";
    }
    lastDetail = (await res.text().catch(() => "")).slice(0, 300);
    if (!RETRYABLE.has(res.status)) {
      throw new Error(`Vision request failed (${res.status}): ${lastDetail}`);
    }
  }
  throw new Error(`Vision model busy after retries: ${lastDetail}`);
}

/** Pulls the first JSON object out of a model response (handles ```json fences). */
export function extractJson(text: string): string {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  const candidate = fenced ? fenced[1] : text;
  const start = candidate.indexOf("{");
  const end = candidate.lastIndexOf("}");
  if (start === -1 || end === -1) return "{}";
  return candidate.slice(start, end + 1);
}
