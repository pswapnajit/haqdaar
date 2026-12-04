import { test } from "node:test";
import assert from "node:assert/strict";
import { toAnthropic, toAnthropicTools, finishReason, safeId } from "../src/translate.ts";

test("system messages become the system text; user turn first and last", () => {
  const r = toAnthropic([
    { role: "system", content: "Be brief." },
    { role: "user", content: "Hi" },
    { role: "system", content: "Later note." },
  ]);
  assert.equal(r.system, "Be brief.\n\nLater note.");
  assert.deepEqual(r.messages, [{ role: "user", content: [{ type: "text", text: "Hi" }] }]);
});

test("tool calls and results pair up, in order, with safe ids", () => {
  const r = toAnthropic([
    { role: "user", content: "Check my mother" },
    { role: "assistant", content: null, tool_calls: [
      { id: "call:1", type: "function", function: { name: "website_check_eligibility", arguments: "{\"people\":[]}" } },
      { id: "call:2", type: "function", function: { name: "nsap_pension_desk", arguments: "{\"request\":\"x\"}" } },
    ] },
    { role: "tool", tool_call_id: "call:2", content: "B" },
    { role: "tool", tool_call_id: "call:1", content: "A" },
  ]);
  assert.equal(r.messages.length, 3);
  const [, a, u] = r.messages;
  assert.equal(a.role, "assistant");
  assert.deepEqual(a.content.map((b: any) => b.id), ["call_1", "call_2"]);
  assert.deepEqual((a.content[0] as any).input, { people: [] });
  assert.equal(u.role, "user");
  assert.deepEqual(u.content.map((b: any) => [b.type, b.tool_use_id, b.content]), [["tool_result", "call_1", "A"], ["tool_result", "call_2", "B"]]);
});

test("a missing tool result is filled and an orphan result becomes text", () => {
  const r = toAnthropic([
    { role: "user", content: "x" },
    { role: "assistant", content: "Let me check.", tool_calls: [{ id: "a", function: { name: "t", arguments: "not json" } }] },
    { role: "tool", tool_call_id: "zzz", content: "stray" },
  ]);
  const u = r.messages[2];
  assert.equal((u.content[0] as any).tool_use_id, "a");
  assert.equal((u.content[0] as any).content, "No result was returned.");
  assert.equal((u.content[1] as any).type, "text");
  assert.deepEqual((r.messages[1].content[1] as any).input, { _unparsed: "not json" });
});

test("conversation ending on the assistant gets a user turn (no prefill)", () => {
  const r = toAnthropic([{ role: "user", content: "a" }, { role: "assistant", content: "b" }]);
  assert.equal(r.messages.at(-1)!.role, "user");
});

test("tools and finish reasons translate", () => {
  const t = toAnthropicTools([{ type: "function", function: { name: "x", parameters: { properties: { a: { type: "string" } } } } }]);
  assert.deepEqual(t, [{ name: "x", description: "x", input_schema: { type: "object", properties: { a: { type: "string" } } } }]);
  assert.equal(finishReason("tool_use"), "tool_calls");
  assert.equal(finishReason("end_turn"), "stop");
  assert.equal(safeId("", "f"), "f");
});
