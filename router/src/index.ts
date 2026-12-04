// Haqdaar's publisher-funded LLM router: the "llm_router.base_url" of the Haqdaar sites.
//
// The agentic-web browser runtime speaks OpenAI chat/completions. This Worker answers
// POST /v1/chat/completions by calling Claude through the Anthropic SDK and streams the
// answer back as OpenAI chunks, so visitors can try the sites without an API key.
// It serves only the Haqdaar origins, always uses one small model, caps output, and
// counts calls per visitor and per day. Visitors who bring their own key never reach it.
import Anthropic from "@anthropic-ai/sdk";
import { DurableObject } from "cloudflare:workers";
import { chunk, finishReason, toAnthropic, toAnthropicTools, type OpenAIMessage, type OpenAITool } from "./translate.ts";

export interface Env {
  ANTHROPIC_API_KEY: string;
  MODEL: string;
  MAX_TOKENS: string;
  CALLS_PER_VISITOR_PER_DAY: string;
  CALLS_PER_DAY: string;
  ALLOWED_ORIGINS: string;
  LEDGER: DurableObjectNamespace<Ledger>;
}

/** True when the page at this origin may use the router. */
export function originAllowed(origin: string | null, env: Env): boolean {
  if (!origin) return false;
  const list = env.ALLOWED_ORIGINS.split(",").map((s) => s.trim()).filter(Boolean);
  if (list.includes(origin)) return true;
  // Cloudflare Pages preview deployments: https://<hash>.haqdaar-<desk>.pages.dev
  return /^https:\/\/[a-z0-9-]+\.haqdaar(-[a-z]+)?\.pages\.dev$/.test(origin)
    || /^http:\/\/(localhost|127\.0\.0\.1):80[89]\d$/.test(origin);
}

function cors(origin: string): Record<string, string> {
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
}

/** A refusal the runtime shows to the visitor as it is (text/plain). */
function refuse(status: number, text: string, headers: Record<string, string> = {}): Response {
  return new Response(text, { status, headers: { ...headers, "Content-Type": "text/plain; charset=utf-8" } });
}

async function visitorKey(request: Request): Promise<string> {
  const ip = request.headers.get("CF-Connecting-IP") || "unknown";
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`haqdaar:${ip}`));
  return [...new Uint8Array(digest)].slice(0, 12).map((b) => b.toString(16).padStart(2, "0")).join("");
}

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);
    const origin = request.headers.get("Origin");
    if (url.pathname === "/" || url.pathname === "/health") {
      return Response.json({ ok: true, service: "haqdaar-llm", model: env.MODEL });
    }
    if (!originAllowed(origin, env)) return refuse(403, "This AI route serves the Haqdaar sites only. Choose your own AI provider in AI model settings.");
    const headers = cors(origin as string);
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });
    if (request.method === "GET" && url.pathname === "/v1/models") {
      return Response.json({ object: "list", data: [{ id: env.MODEL, object: "model" }] }, { headers });
    }
    if (request.method !== "POST" || url.pathname !== "/v1/chat/completions") return refuse(404, "Not found.", headers);

    const raw = await request.text();
    if (raw.length > 400_000) return refuse(413, "This conversation is too long for the free AI route. Start a new chat.", headers);
    let body: { messages?: OpenAIMessage[]; tools?: OpenAITool[] };
    try {
      body = JSON.parse(raw);
    } catch {
      return refuse(400, "The request was not valid JSON.", headers);
    }

    const ledger = env.LEDGER.get(env.LEDGER.idFromName("ledger"));
    const admitted = await ledger.admit(await visitorKey(request), Number(env.CALLS_PER_VISITOR_PER_DAY), Number(env.CALLS_PER_DAY));
    if (!admitted.ok) {
      return refuse(429, admitted.reason === "visitor"
        ? "You have used today's free AI allowance on Haqdaar. The checks on the page still work without AI, or choose your own AI provider in AI model settings."
        : "Haqdaar's free AI allowance for today is used up. The checks on the page still work without AI, or choose your own AI provider in AI model settings.", headers);
    }

    const { system, messages } = toAnthropic(body.messages || []);
    const tools = toAnthropicTools(body.tools);
    const client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY });
    const id = `chatcmpl-${crypto.randomUUID()}`;
    const model = env.MODEL;
    const { readable, writable } = new TransformStream<Uint8Array, Uint8Array>();
    const writer = writable.getWriter();
    const enc = new TextEncoder();
    const send = (s: string) => writer.write(enc.encode(s));

    const run = async () => {
      try {
        const stream = client.messages.stream({
          model,
          max_tokens: Number(env.MAX_TOKENS) || 2048,
          thinking: { type: "disabled" },
          ...(system ? { system } : {}),
          messages,
          ...(tools.length ? { tools, tool_choice: { type: "auto" as const } } : {}),
        });
        await send(chunk(id, model, { role: "assistant", content: "" }));
        for await (const event of stream) {
          if (event.type === "content_block_delta" && event.delta.type === "text_delta" && event.delta.text) {
            await send(chunk(id, model, { content: event.delta.text }));
          }
        }
        const final = await stream.finalMessage();
        let index = 0;
        for (const block of final.content) {
          if (block.type === "tool_use") {
            await send(chunk(id, model, {
              tool_calls: [{ index, id: block.id, type: "function", function: { name: block.name, arguments: JSON.stringify(block.input ?? {}) } }],
            }));
            index += 1;
          }
        }
        if (final.stop_reason === "refusal") {
          await send(chunk(id, model, { content: "\n\n(The AI declined to answer this. The checks on the page still work.)" }));
        }
        const usage = {
          prompt_tokens: final.usage.input_tokens + (final.usage.cache_read_input_tokens || 0) + (final.usage.cache_creation_input_tokens || 0),
          completion_tokens: final.usage.output_tokens,
          total_tokens: final.usage.input_tokens + final.usage.output_tokens,
        };
        await send(chunk(id, model, {}, finishReason(final.stop_reason), usage));
        await send("data: [DONE]\n\n");
      } catch (error) {
        const status = error instanceof Anthropic.APIError ? error.status : 0;
        console.error("haqdaar-llm upstream error", status, String(error).slice(0, 300));
        await send(chunk(id, model, { content: "The free AI route could not answer just now. Try again in a minute, or choose your own AI provider in AI model settings." }, "stop"));
        await send("data: [DONE]\n\n");
      } finally {
        await writer.close().catch(() => {});
      }
    };
    // Keep the Worker alive until the stream ends.
    ctx.waitUntil(run());
    return new Response(readable, {
      headers: { ...headers, "Content-Type": "text/event-stream; charset=utf-8", "Cache-Control": "no-store", "X-Nsdeploy-LLM-Route": "publisher-funded" },
    });
  },
};

/** Counts calls per visitor and per day, in one SQLite-backed Durable Object. */
export class Ledger extends DurableObject<Env> {
  async admit(key: string, perVisitor: number, perDay: number): Promise<{ ok: boolean; reason?: "visitor" | "global" }> {
    const day = new Date().toISOString().slice(0, 10);
    const k = `${day}:${key}`;
    const g = `${day}:global`;
    const [n, total] = await Promise.all([this.ctx.storage.get<number>(k), this.ctx.storage.get<number>(g)]);
    if ((n ?? 0) >= perVisitor) return { ok: false, reason: "visitor" };
    if ((total ?? 0) >= perDay) return { ok: false, reason: "global" };
    await this.ctx.storage.put({ [k]: (n ?? 0) + 1, [g]: (total ?? 0) + 1 });
    if (!(await this.ctx.storage.get<boolean>(`swept:${day}`))) {
      const old = await this.ctx.storage.list({ end: day });
      await this.ctx.storage.delete([...old.keys()].filter((x) => !x.startsWith(day)));
      await this.ctx.storage.put(`swept:${day}`, true);
    }
    return { ok: true };
  }
}
