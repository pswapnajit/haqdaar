import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { checkDesk, checkScheme, evaluate, inputSchema, lintDesk, deskFields } from "../kit/rules.js";
import { checkSchema, validateData } from "../agentify/runtime/actions.js";

const desk = (id) => JSON.parse(readFileSync(new URL(`../desks/${id}/desk.json`, import.meta.url)));
const DESKS = readdirSync(new URL("../desks/", import.meta.url));
const verdict = (answer, scheme, who) => answer.results.find((r) => r.scheme === scheme && r.who === who);

test("every desk's rules are sound and its input schema passes the runtime's checker", () => {
  assert.deepEqual(DESKS.sort(), ["finance", "health", "kisan", "pension"]);
  for (const id of DESKS) {
    const rules = desk(id);
    assert.deepEqual(lintDesk(rules), [], id);
    checkSchema(inputSchema(rules));
  }
});

test("three-valued logic: missing facts give null, not false", () => {
  const facts = { person: { who: "x", age: 65 }, household: {} };
  assert.equal(evaluate({ all: [{ age: { ">=": 60 } }, { bpl: true }] }, facts), null);
  assert.equal(evaluate({ all: [{ age: { ">=": 70 } }, { bpl: true }] }, facts), false);
  assert.equal(evaluate({ any: [{ age: { ">=": 60 } }, { bpl: true }] }, facts), true);
  assert.equal(evaluate({ not: { bpl: true } }, facts), null);
});

test("a widowed BPL mother of 64 gets the old-age and widow pensions, with ₹200 and ₹300", () => {
  const answer = checkDesk(desk("pension"), {
    household: { bpl: true },
    people: [{ who: "mother", age: 64, sex: "female", widowed: true, disability_percent: 0 }],
  });
  assert.equal(verdict(answer, "ignoaps", "mother").verdict, "eligible");
  assert.match(verdict(answer, "ignoaps", "mother").benefit, /₹200/);
  assert.equal(verdict(answer, "ignwps", "mother").verdict, "eligible");
  assert.equal(verdict(answer, "igndps", "mother").verdict, "not_eligible");
  assert.deepEqual(answer.read, ["bpl", "age", "sex", "widowed", "disability_percent"]);
});

test("an 82-year-old widow is pointed to the ₹500 old-age pension, not the widow pension", () => {
  const answer = checkDesk(desk("pension"), {
    household: { bpl: true },
    people: [{ who: "grandmother", age: 82, sex: "female", widowed: true }],
  });
  assert.match(verdict(answer, "ignoaps", "grandmother").benefit, /₹500/);
  const widow = verdict(answer, "ignwps", "grandmother");
  assert.equal(widow.verdict, "not_eligible");
  assert.match(widow.why[0], /old-age pension pays ₹500/);
});

test("an unknown BPL status asks the question instead of guessing", () => {
  const answer = checkDesk(desk("pension"), { household: {}, people: [{ who: "father", age: 67, sex: "male" }] });
  const old = verdict(answer, "ignoaps", "father");
  assert.equal(old.verdict, "need_info");
  assert.deepEqual(old.questions.map((q) => q.field), ["bpl"]);
  assert.equal(old.benefit.length > 0, true);
});

test("a failed requirement wins over missing facts", () => {
  const answer = checkDesk(desk("pension"), { household: {}, people: [{ who: "son", age: 30, sex: "male" }] });
  assert.equal(verdict(answer, "ignoaps", "son").verdict, "not_eligible");
  assert.deepEqual(verdict(answer, "ignoaps", "son").questions, []);
});

test("PM-KISAN: land qualifies the family; any one exclusion removes it", () => {
  const rules = desk("kisan");
  const clean = {
    cultivable_land_in_family_name: true,
    any_member_income_tax_last_year: false,
    any_member_govt_employee: false,
    any_member_pension_10k: false,
    any_member_practising_professional: false,
    any_member_constitutional_post: false,
  };
  assert.equal(verdict(checkDesk(rules, { household: clean }), "pm_kisan", "household").verdict, "eligible");
  const taxed = checkDesk(rules, { household: { ...clean, any_member_income_tax_last_year: true } });
  assert.equal(verdict(taxed, "pm_kisan", "household").verdict, "not_eligible");
  assert.match(verdict(taxed, "pm_kisan", "household").why[0], /income tax/);
  const unsure = checkDesk(rules, { household: { cultivable_land_in_family_name: true } });
  assert.equal(verdict(unsure, "pm_kisan", "household").verdict, "need_info");
  assert.equal(verdict(unsure, "pm_kisan", "household").questions.length, 5);
  assert.deepEqual(deskFields(rules).person, []);
});

test("health: 70+ gets the Vay Vandana card; family cover under 70 is a check on the official list", () => {
  const answer = checkDesk(desk("health"), { household: {}, people: [{ who: "father", age: 71 }, { who: "son", age: 35 }] });
  assert.equal(verdict(answer, "ayushman_vay_vandana", "father").verdict, "eligible");
  assert.equal(verdict(answer, "ayushman_vay_vandana", "son").verdict, "not_eligible");
  const family = verdict(answer, "pmjay_family", "household");
  assert.equal(family.verdict, "check");
  assert.match(family.why[0], /SECC 2011/);
  assert.deepEqual(answer.read, ["age"]);
});

test("finance: APY bars past taxpayers; SSY stops at two accounts and at age 10", () => {
  const rules = desk("finance");
  const answer = checkDesk(rules, {
    household: { ssy_accounts_open: 0 },
    people: [
      { who: "son", age: 35, sex: "male", has_bank_account: true, income_tax_payer_ever: true },
      { who: "daughter", age: 7, sex: "female" },
      { who: "older daughter", age: 11, sex: "female" },
    ],
  });
  assert.equal(verdict(answer, "apy", "son").verdict, "not_eligible");
  assert.equal(verdict(answer, "pmjjby", "son").verdict, "eligible");
  assert.equal(verdict(answer, "pmsby", "son").verdict, "eligible");
  assert.equal(verdict(answer, "ssy", "daughter").verdict, "eligible");
  assert.equal(verdict(answer, "ssy", "older daughter").verdict, "not_eligible");
  const full = checkDesk(rules, { household: { ssy_accounts_open: 2 }, people: [{ who: "baby", age: 1, sex: "female" }] });
  assert.equal(verdict(full, "ssy", "baby").verdict, "not_eligible");
});

test("a desk's schema refuses facts its rules do not read, such as a name", () => {
  const schema = inputSchema(desk("pension"));
  validateData(schema, { household: { bpl: true }, people: [{ who: "mother", age: 64 }] });
  assert.throws(() => validateData(schema, { household: {}, people: [{ who: "mother", name: "Kamala" }] }), /Unexpected/);
  assert.throws(() => validateData(schema, { household: { any_member_income_tax_last_year: true }, people: [{ who: "x" }] }), /Unexpected/);
});

test("checkScheme reports documents only when eligible", () => {
  const scheme = desk("pension").schemes[0];
  const yes = checkScheme(scheme, { person: { who: "a", age: 70 }, household: { bpl: true } });
  const no = checkScheme(scheme, { person: { who: "b", age: 50 }, household: { bpl: true } });
  assert.ok(yes.documents.length > 0);
  assert.deepEqual(no.documents, []);
  assert.equal(no.benefit, "");
});
