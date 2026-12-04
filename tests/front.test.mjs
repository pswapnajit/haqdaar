// The front page's data minimisation and verdict checking, without a browser.
import { test } from "node:test";
import assert from "node:assert/strict";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

// Lay the page out as the build does: front-page.js next to kit/.
const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const site = mkdtempSync(path.join(tmpdir(), "haqdaar-front-"));
mkdirSync(path.join(site, "kit"));
copyFileSync(path.join(root, "kit/front-site/front-page.js"), path.join(site, "front-page.js"));
for (const f of ["rules.js", "fields.js"]) copyFileSync(path.join(root, "kit", f), path.join(site, "kit", f));
const { Haqdaar } = await import(pathToFileURL(path.join(site, "front-page.js")).href);

const ids = ["pension", "kisan", "health", "finance"];
function reset(card) {
  Haqdaar.config = { desks: ids.map((id) => ({ id, name: id, covers: "", tool: `${id}_desk`, page: `https://haqdaar-${id}.pages.dev/` })) };
  for (const id of ids) Haqdaar.desks[id] = JSON.parse(readFileSync(new URL(`../desks/${id}/desk.json`, import.meta.url)));
  Haqdaar.card = structuredClone(card);
  Haqdaar.answers = {};
  Haqdaar.render = () => {};
  Haqdaar.renderForm = () => {};
}

const family = {
  household: { bpl: true, cultivable_land_in_family_name: true },
  people: [{ who: "me" }, { who: "mother", age: 64, sex: "female", widowed: true }, { who: "father", age: 72, sex: "male" }],
};

test("each desk is told only the facts its rules read", () => {
  reset(family);
  const kisan = Haqdaar.packet("kisan");
  assert.deepEqual(kisan.facts, { household: { cultivable_land_in_family_name: true } });
  assert.ok(!/64|mother|BPL/.test(kisan.text));
  const health = Haqdaar.packet("health");
  assert.deepEqual(health.facts.people, [{ who: "mother", age: 64 }, { who: "father", age: 72 }]);
  assert.ok(health.kept.includes("widowed") && health.kept.includes("bpl"));
  const pension = Haqdaar.packet("pension");
  assert.ok(pension.text.length < 140, pension.text);
  assert.ok(!pension.text.includes("me;"), "a person with no facts is left out");
});

test("matching verdicts are confirmed, a wrong one is flagged with the rules' verdict", () => {
  reset(family);
  const ok = Haqdaar.recordAnswer({ desk: "pension", results: [
    { scheme: "Old-age pension", who: "mother", verdict: "eligible" },
    { scheme: "Widow pension (IGNWPS)", who: "mother", verdict: "eligible" },
    { scheme: "Old-age pension", who: "father", verdict: "not_eligible" },
  ] });
  assert.equal(ok.matched, 2);
  assert.equal(ok.mismatches.length, 1);
  assert.equal(ok.mismatches[0].published_rules_say, "eligible");
});

test("scheme names in the desk agent's own words still match", () => {
  reset(family);
  const r = Haqdaar.recordAnswer({ desk: "health", results: [
    { scheme: "Ayushman Vay Vandana card (70+)", who: "father", verdict: "eligible" },
    { scheme: "PM-JAY family cover", verdict: "check" },
  ] });
  assert.equal(r.matched, 2, JSON.stringify(r));
  assert.deepEqual(r.not_found, []);
});

test("the assistant's card update replaces the empty placeholder row", () => {
  reset({ household: {}, people: [{ who: "me" }] });
  const s = Haqdaar.setHousehold({ household: { bpl: true }, people: [{ who: "mother", age: 64 }] });
  assert.deepEqual(s.people.map((p) => p.who), ["mother"]);
  assert.equal(s.desks.find((d) => d.desk === "health").ready, true);
});

test("an age already in the relation is not repeated", () => {
  reset({ household: {}, people: [{ who: "daughter, 6", age: 6, sex: "female" }] });
  assert.match(Haqdaar.packet("finance").text, /People: daughter, 6, female\./);
});
