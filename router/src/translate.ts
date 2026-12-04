// Translate between the OpenAI chat/completions shape the agentic-web browser runtime
// speaks and the Anthropic Messages API. Pure functions, so they run in tests too.

export interface OpenAIToolCall {
  id?: string;
  type?: string;
  function: { name: string; arguments?: string };
}

export interface OpenAIMessage {
  role: "system" | "developer" | "user" | "assistant" | "tool";
  content?: string | Array<{ type: string; text?: string }> | null;
  tool_calls?: OpenAIToolCall[];
  tool_call_id?: string;
}

export interface OpenAITool {
  type?: string;
  function: { name: string; description?: string; parameters?: Record<string, unknown> };
}

type TextBlock = { type: "text"; text: string };
type ToolUseBlock = { type: "tool_use"; id: string; name: string; input: Record<string, unknown> };
type ToolResultBlock = { type: "tool_result"; tool_use_id: string; content: string };
type Block = TextBlock | ToolUseBlock | ToolResultBlock;

export interface AnthropicMessage {
  role: "user" | "assistant";
  content: Block[];
}

export interface AnthropicTool {
  name: string;
  description: string;
  input_schema: Record<string, unknown>;
}

/**
 * Make an id the Messages API accepts (letters, digits, _ and -), the same way each time,
 * so a tool call and its result still match.
 */
export function safeId(id: string | undefined, fallback: string): string {
  const clean = String(id || "").replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 64);
  return clean || fallback;
}

/** The plain text of an OpenAI content field. */
export function textOf(content: OpenAIMessage["content"]): string {
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    return content.map((part) => (part && typeof part.text === "string" ? part.text : "")).join("");
  }
  return "";
}

/** Parse a tool call's JSON arguments into an object; anything else becomes {}. */
export function parseArgs(raw: string | undefined): Record<string, unknown> {
  if (!raw) return {};
  try {
    const value = JSON.parse(raw);
    return value && typeof value === "object" && !Array.isArray(value) ? value : { value };
  } catch {
    return { _unparsed: raw.slice(0, 2000) };
  }
}

/**
 * Convert an OpenAI message list to a Messages API request's system text and messages.
 *
 * System and developer messages become the system text. Tool results become tool_result
 * blocks in a user turn. Turns of the same role merge, every tool_use gets a result, the
 * first turn is a user turn and the last one is too (the model takes no prefill).
 */
export function toAnthropic(messages: OpenAIMessage[]): { system: string; messages: AnthropicMessage[] } {
  const system: string[] = [];
  const out: AnthropicMessage[] = [];
  let n = 0;
  const push = (role: "user" | "assistant", blocks: Block[]) => {
    if (!blocks.length) return;
    const last = out[out.length - 1];
    if (last && last.role === role) last.content.push(...blocks);
    else out.push({ role, content: blocks });
  };
  for (const m of messages || []) {
    if (m.role === "system" || m.role === "developer") {
      const t = textOf(m.content).trim();
      if (t) system.push(t);
    } else if (m.role === "user") {
      const t = textOf(m.content);
      push("user", t.trim() ? [{ type: "text", text: t }] : []);
    } else if (m.role === "assistant") {
      const blocks: Block[] = [];
      const t = textOf(m.content);
      if (t.trim()) blocks.push({ type: "text", text: t });
      for (const call of m.tool_calls || []) {
        n += 1;
        blocks.push({ type: "tool_use", id: safeId(call.id, `call_${n}`), name: call.function?.name || "unknown", input: parseArgs(call.function?.arguments) });
      }
      push("assistant", blocks);
    } else if (m.role === "tool") {
      push("user", [{ type: "tool_result", tool_use_id: safeId(m.tool_call_id, "missing"), content: textOf(m.content) || "(empty)" }]);
    }
  }
  return { system: system.join("\n\n"), messages: repair(out) };
}

/**
 * Make the turn list valid: tool results right after their tool_use, results first in
 * their user turn, no orphan results, a user turn first and last.
 */
function repair(turns: AnthropicMessage[]): AnthropicMessage[] {
  const fixed: AnthropicMessage[] = [];
  for (let i = 0; i < turns.length; i++) {
    const turn = turns[i];
    if (turn.role === "assistant") {
      fixed.push(turn);
      const uses = turn.content.filter((b): b is ToolUseBlock => b.type === "tool_use");
      if (!uses.length) continue;
      const next = turns[i + 1]?.role === "user" ? turns[++i] : { role: "user" as const, content: [] as Block[] };
      const results = next.content.filter((b): b is ToolResultBlock => b.type === "tool_result");
      const others = next.content.filter((b) => b.type !== "tool_result");
      const byId = new Map(results.map((r) => [r.tool_use_id, r]));
      const ordered: Block[] = uses.map((u) => byId.get(u.id) || { type: "tool_result", tool_use_id: u.id, content: "No result was returned." });
      const extra = results.filter((r) => !uses.some((u) => u.id === r.tool_use_id))
        .map((r): TextBlock => ({ type: "text", text: `Tool result: ${r.content}` }));
      fixed.push({ role: "user", content: [...ordered, ...extra, ...others] });
    } else {
      const content = turn.content.map((b): Block => (b.type === "tool_result" ? { type: "text", text: `Tool result: ${b.content}` } : b));
      const last = fixed[fixed.length - 1];
      if (last && last.role === "user") last.content.push(...content);
      else fixed.push({ role: "user", content });
    }
  }
  if (!fixed.length || fixed[0].role !== "user") fixed.unshift({ role: "user", content: [{ type: "text", text: "(The conversation starts.)" }] });
  if (fixed[fixed.length - 1].role !== "user") fixed.push({ role: "user", content: [{ type: "text", text: "Continue." }] });
  return fixed;
}

/** Convert OpenAI function tools to Messages API tools. */
export function toAnthropicTools(tools: OpenAITool[] | undefined): AnthropicTool[] {
  return (tools || [])
    .filter((t) => t && t.function && t.function.name)
    .map((t) => ({
      name: t.function.name,
      description: t.function.description || t.function.name,
      input_schema: t.function.parameters && typeof t.function.parameters === "object"
        ? { type: "object", ...t.function.parameters }
        : { type: "object", properties: {} },
    }));
}

/** The OpenAI finish_reason for a Messages API stop_reason. */
export function finishReason(stop: string | null | undefined): string {
  if (stop === "tool_use") return "tool_calls";
  if (stop === "max_tokens") return "length";
  if (stop === "refusal") return "content_filter";
  return "stop";
}

/** One OpenAI stream chunk as an SSE line. */
export function chunk(id: string, model: string, delta: Record<string, unknown>, finish: string | null = null, usage?: Record<string, number>): string {
  const body: Record<string, unknown> = {
    id,
    object: "chat.completion.chunk",
    created: Math.floor(Date.now() / 1000),
    model,
    choices: [{ index: 0, delta, finish_reason: finish }],
  };
  if (usage) body.usage = usage;
  return `data: ${JSON.stringify(body)}\n\n`;
}
