// Rules as data: a desk publishes its schemes' eligibility rules as JSON, and this module
// runs them. It has no DOM and no network, so the same code runs on a desk's page, in its
// action bridge, in a caller's page that checks a relayed answer, and in Node tests.
//
// A test is three-valued: true, false or null (a fact it needs is missing). A scheme's
// verdict is:
//   "eligible"      every requirement holds and no exclusion applies;
//   "not_eligible"  a requirement fails or an exclusion applies, with the reason;
//   "need_info"     nothing fails yet, but a fact is missing, with the question to ask;
//   "check"         the rules met so far cannot settle it here (for example a list only
//                   the department holds), with where to check.

import { FIELDS, fieldSchema } from "./fields.js";

const COMPARE = {
  "==": (a, b) => a === b,
  "!=": (a, b) => a !== b,
  ">=": (a, b) => a >= b,
  "<=": (a, b) => a <= b,
  ">": (a, b) => a > b,
  "<": (a, b) => a < b,
};

/**
 * Evaluate one test against a person and their household.
 *
 * A test is {all: [...]}, {any: [...]}, {not: test}, or {field: {op: value}} where op is
 * one of ==, !=, >=, <=, >, <. {field: value} is short for {field: {"==": value}}.
 *
 * :param test: The test.
 * :param facts: {person, household}; person is null for a household scheme.
 * :param missing: A Set that collects the names of missing fields the result depends on.
 * :return: true, false, or null when a needed fact is missing.
 */
export function evaluate(test, facts, missing = new Set()) {
  if (test.all) {
    let result = true;
    for (const part of test.all) {
      const value = evaluate(part, facts, missing);
      if (value === false) return false;
      if (value === null) result = null;
    }
    return result;
  }
  if (test.any) {
    let result = false;
    for (const part of test.any) {
      const value = evaluate(part, facts, missing);
      if (value === true) return true;
      if (value === null) result = null;
    }
    return result;
  }
  if (test.not) {
    const value = evaluate(test.not, facts, missing);
    return value === null ? null : !value;
  }
  const keys = Object.keys(test);
  if (keys.length !== 1) {
    throw new Error(`A test names exactly one field: ${JSON.stringify(test)}`);
  }
  const name = keys[0];
  const field = FIELDS[name];
  if (!field) {
    throw new Error(`Unknown field "${name}" in a rule.`);
  }
  const source = field.scope === "person" ? facts.person : facts.household;
  const value = source ? source[name] : undefined;
  if (value === undefined || value === null) {
    missing.add(name);
    return null;
  }
  let condition = test[name];
  if (condition === null || typeof condition !== "object") {
    condition = { "==": condition };
  }
  for (const [op, expected] of Object.entries(condition)) {
    const compare = COMPARE[op];
    if (!compare) {
      throw new Error(`Unknown operator "${op}" in a rule.`);
    }
    if (!compare(value, expected)) return false;
  }
  return true;
}

/**
 * List every field a test reads.
 *
 * :param test: The test.
 * :param into: The Set to add field names to.
 * :return: The same Set.
 */
export function fieldsOf(test, into = new Set()) {
  if (!test) return into;
  for (const key of ["all", "any"]) {
    if (test[key]) {
      for (const part of test[key]) fieldsOf(part, into);
      return into;
    }
  }
  if (test.not) return fieldsOf(test.not, into);
  for (const name of Object.keys(test)) into.add(name);
  return into;
}

/**
 * List every field a desk's schemes read, person fields and household fields apart.
 *
 * :param desk: The desk's rules document.
 * :return: {person: [...], household: [...]}, each sorted in FIELDS order.
 */
export function deskFields(desk) {
  const names = new Set();
  for (const scheme of desk.schemes) {
    for (const rule of [...(scheme.requires || []), ...(scheme.excludes || [])]) {
      fieldsOf(rule.test, names);
    }
    for (const amount of scheme.benefit || []) {
      fieldsOf(amount.if, names);
    }
  }
  const order = Object.keys(FIELDS).filter((name) => names.has(name));
  return {
    person: order.filter((name) => FIELDS[name].scope === "person"),
    household: order.filter((name) => FIELDS[name].scope === "household"),
  };
}

/**
 * Build the input schema of a desk's check: the household's facts and the people's facts
 * that its rules read, and nothing else.
 *
 * :param desk: The desk's rules document.
 * :return: The JSON Schema of the check's arguments.
 */
export function inputSchema(desk) {
  const fields = deskFields(desk);
  const household = {};
  for (const name of fields.household) household[name] = fieldSchema(name);
  const person = {
    who: {
      type: "string",
      minLength: 1,
      maxLength: 40,
      description: "Who this is in the family, such as \"mother\" or \"son, 12\". Never a name or ID.",
    },
  };
  for (const name of fields.person) person[name] = fieldSchema(name);
  const properties = {
    household: {
      type: "object",
      additionalProperties: false,
      properties: household,
      description: "Facts about the whole household. Leave out what is not known.",
    },
  };
  const required = ["household"];
  if (fields.person.length) {
    properties.people = {
      type: "array",
      minItems: 1,
      maxItems: 12,
      items: {
        type: "object",
        additionalProperties: false,
        required: ["who"],
        properties: person,
      },
      description: "One entry per family member to check. Leave out facts that are not known.",
    };
    required.push("people");
  }
  return { type: "object", additionalProperties: false, required, properties };
}

/**
 * Pick the benefit text that applies, from a scheme's benefit list.
 *
 * :param scheme: The scheme.
 * :param facts: {person, household}.
 * :return: The first benefit text whose condition holds, or whose condition is absent.
 */
function benefitText(scheme, facts) {
  for (const amount of scheme.benefit || []) {
    if (!amount.if || evaluate(amount.if, facts) === true) return amount.text;
  }
  return "";
}

/**
 * Check one scheme for one person, or for the household.
 *
 * :param scheme: The scheme's rules.
 * :param facts: {person, household}; person is null for a household scheme.
 * :return: The result: verdict, reasons, questions for missing facts, and the scheme's
 *   benefit, documents, where to apply and its source.
 */
export function checkScheme(scheme, facts) {
  const reasons = [];
  const missing = new Set();
  let failed = false;
  for (const rule of scheme.requires || []) {
    const value = evaluate(rule.test, facts, missing);
    if (value === false) {
      failed = true;
      reasons.push(rule.fail);
    }
  }
  for (const rule of scheme.excludes || []) {
    const value = evaluate(rule.test, facts, missing);
    if (value === true) {
      failed = true;
      reasons.push(rule.reason);
    }
  }
  let verdict;
  if (failed) {
    verdict = "not_eligible";
  } else if (missing.size) {
    verdict = "need_info";
  } else {
    verdict = scheme.when_met || "eligible";
    if (scheme.met_note) reasons.push(scheme.met_note);
  }
  const result = {
    scheme: scheme.id,
    name: scheme.name,
    short: scheme.short,
    who: facts.person ? facts.person.who : "household",
    verdict,
    why: reasons,
    questions: verdict === "need_info"
      ? [...missing].map((name) => ({ field: name, question: FIELDS[name].question }))
      : [],
    benefit: verdict === "not_eligible" ? "" : benefitText(scheme, facts),
    documents: verdict === "eligible" ? scheme.documents || [] : [],
    apply: scheme.apply,
    source: scheme.source,
  };
  return result;
}

/**
 * Run every scheme of a desk for a household: household schemes once, person schemes
 * once per person.
 *
 * :param desk: The desk's rules document.
 * :param input: {household, people}, as the desk's input schema allows.
 * :return: The desk's answer: its name, the rules' date, every result, and the facts it read.
 */
export function checkDesk(desk, input) {
  const household = input.household || {};
  const people = input.people || [];
  const results = [];
  for (const scheme of desk.schemes) {
    if (scheme.per === "household") {
      results.push(checkScheme(scheme, { person: null, household }));
    } else {
      for (const person of people) {
        results.push(checkScheme(scheme, { person, household }));
      }
    }
  }
  const fields = deskFields(desk);
  return {
    desk: desk.name,
    department: desk.department,
    rules_as_of: desk.rules_as_of,
    results,
    read: [...fields.household, ...fields.person],
    note: desk.note,
  };
}

/**
 * Check a desk's rules document for mistakes a publisher could make: unknown fields or
 * operators, a scheme without a source, a rule without its reason.
 *
 * :param desk: The desk's rules document.
 * :return: A list of problems; empty when the document is sound.
 */
export function lintDesk(desk) {
  const problems = [];
  const ids = new Set();
  for (const key of ["id", "name", "department", "rules_as_of", "schemes"]) {
    if (!desk[key]) problems.push(`The desk has no "${key}".`);
  }
  for (const scheme of desk.schemes || []) {
    const where = `Scheme "${scheme.id}"`;
    if (ids.has(scheme.id)) problems.push(`${where} appears twice.`);
    ids.add(scheme.id);
    if (!["person", "household"].includes(scheme.per)) problems.push(`${where}: "per" must be "person" or "household".`);
    for (const key of ["name", "short", "source", "apply"]) {
      if (!scheme[key]) problems.push(`${where} has no "${key}".`);
    }
    if (!/^https:\/\//.test(scheme.source || "")) problems.push(`${where}: "source" must be an https link to the official rule.`);
    for (const rule of scheme.requires || []) {
      if (!rule.fail) problems.push(`${where}: a requirement has no "fail" reason.`);
    }
    for (const rule of scheme.excludes || []) {
      if (!rule.reason) problems.push(`${where}: an exclusion has no "reason".`);
    }
    try {
      const probe = { person: { who: "probe" }, household: {} };
      for (const rule of [...(scheme.requires || []), ...(scheme.excludes || [])]) {
        evaluate(rule.test, probe);
        for (const name of fieldsOf(rule.test)) {
          if (scheme.per === "household" && FIELDS[name]?.scope === "person") {
            problems.push(`${where} is per household but reads the person field "${name}".`);
          }
        }
      }
    } catch (error) {
      problems.push(`${where}: ${error.message}`);
    }
  }
  return problems;
}
