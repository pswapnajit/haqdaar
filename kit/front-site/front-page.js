// Haqdaar's front page: one family card, four department desks.
//
// The family card is the only place the family's facts live, in this browser tab. For each
// desk the page works out the request to send it: only the facts that desk's published
// rules read. The desks answer either here, by running each desk's published rules on the
// page (no AI), or through the assistant, which asks each desk's own agent on that desk's
// site. Every verdict a desk's agent reports is checked again against that desk's rules.
import { FIELDS } from "./kit/fields.js";
import { checkDesk, deskFields } from "./kit/rules.js";

/**
 * Build an element. Text children become text nodes, so data never becomes markup.
 *
 * :param tag: The tag name.
 * :param attrs: Attributes; class sets className; null, undefined and false are skipped.
 * :param children: Nodes, strings or nested arrays of them.
 * :return: The element.
 */
export function h(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value === undefined || value === null || value === false) continue;
    if (key === "class") node.className = value;
    else node.setAttribute(key, value === true ? "" : value);
  }
  for (const child of children.flat(Infinity)) {
    if (child === undefined || child === null || child === false) continue;
    node.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return node;
}

export const VERDICT_LABEL = {
  eligible: "Eligible",
  not_eligible: "Not eligible",
  need_info: "Need one more fact",
  check: "Check on the official list",
};

/** Short names for the privacy receipt. */
const SHORT = {
  age: "Ages", sex: "Sex", widowed: "Widowhood", disability_percent: "Disability", has_bank_account: "Bank accounts",
  income_tax_payer_ever: "Tax history", bpl: "BPL status", cultivable_land_in_family_name: "Farmland",
  any_member_income_tax_last_year: "Income tax last year", any_member_govt_employee: "Government jobs",
  any_member_pension_10k: "Large pensions", any_member_practising_professional: "Professions",
  any_member_constitutional_post: "Public office", ssy_accounts_open: "Sukanya accounts",
};

const VERDICT_ORDER = { eligible: 0, check: 1, need_info: 2, not_eligible: 3 };

/** How each fact reads in a request to a desk. */
const SAY = {
  age: (v) => `${v}`,
  sex: (v) => v,
  widowed: (v) => (v ? "widowed" : "not widowed"),
  disability_percent: (v) => `disability ${v}%`,
  has_bank_account: (v) => (v ? "has bank account" : "no bank account"),
  income_tax_payer_ever: (v) => (v ? "has paid income tax" : "never paid income tax"),
  bpl: (v) => (v ? "BPL" : "not BPL"),
  cultivable_land_in_family_name: (v) => (v ? "has farmland in a member's name" : "no farmland"),
  any_member_income_tax_last_year: (v) => (v ? "someone paid income tax last year" : "no income tax last year"),
  any_member_govt_employee: (v) => (v ? "a govt employee in family" : "no govt employee"),
  any_member_pension_10k: (v) => (v ? "someone gets pension ≥₹10k/month" : "no pension ≥₹10k"),
  any_member_practising_professional: (v) => (v ? "a practising professional in family" : "no practising professional"),
  any_member_constitutional_post: (v) => (v ? "someone held a constitutional post" : "no constitutional post"),
  ssy_accounts_open: (v) => `${v} Sukanya accounts open`,
};

/**
 * The page: the family card, the desks' board, the privacy receipt.
 */
export class Haqdaar {
  /** haqdaar.json: the desks this page asks, with their sites and network URLs. */
  static config = null;
  /** Each desk's published rules, by desk id. */
  static desks = {};
  /** Per desk: true when the desk's live desk.json matches this page's copy, false when not, null when unreadable. */
  static live = {};
  /** The family card. People are named by relation, never by name. */
  static card = { household: {}, people: [{ who: "me" }] };
  /** Goes up by one on every change to the card. */
  static version = 0;
  /** Per desk: {by: "page" | "agent", check, agent: [{scheme, who, verdict}], mismatches}. */
  static answers = {};
  static ready = null;

  /**
   * Load the configuration and every desk's rules once.
   *
   * :return: The configuration.
   */
  static load() {
    Haqdaar.ready ||= (async () => {
      const base = new URL("./", import.meta.url);
      Haqdaar.config = await (await fetch(new URL("haqdaar.json", base))).json();
      await Promise.all(Haqdaar.config.desks.map(async (d) => {
        const copy = await (await fetch(new URL(d.rules, base))).json();
        Haqdaar.desks[d.id] = copy;
        try {
          const live = await (await fetch(d.live_rules, { cache: "no-store" })).json();
          Haqdaar.live[d.id] = JSON.stringify(live) === JSON.stringify(copy);
          if (Haqdaar.live[d.id] === false) Haqdaar.desks[d.id] = live;
        } catch {
          Haqdaar.live[d.id] = null;
        }
      }));
      return Haqdaar.config;
    })();
    return Haqdaar.ready;
  }

  /**
   * Every fact any desk reads, in catalog order.
   *
   * :return: {household: [...], person: [...]}.
   */
  static allFields() {
    const household = new Set();
    const person = new Set();
    for (const desk of Object.values(Haqdaar.desks)) {
      const f = deskFields(desk);
      f.household.forEach((n) => household.add(n));
      f.person.forEach((n) => person.add(n));
    }
    const order = Object.keys(FIELDS);
    return {
      household: order.filter((n) => household.has(n)),
      person: order.filter((n) => person.has(n)),
    };
  }

  /**
   * What one desk gets: only the facts its rules read, as data and as a short request.
   *
   * :param id: The desk id.
   * :return: {facts, text, shared, kept, missing}.
   */
  static packet(id) {
    const desk = Haqdaar.desks[id];
    const f = deskFields(desk);
    const household = {};
    for (const n of f.household) if (Haqdaar.card.household[n] !== undefined) household[n] = Haqdaar.card.household[n];
    const people = f.person.length
      ? Haqdaar.card.people.filter((p) => Object.keys(p).some((k) => k !== "who")).map((p) => {
        const out = { who: p.who };
        for (const n of f.person) if (p[n] !== undefined) out[n] = p[n];
        return out;
      })
      : [];
    const parts = [];
    const hh = Object.entries(household).map(([n, v]) => SAY[n](v));
    if (hh.length) parts.push(`Household: ${hh.join(", ")}.`);
    if (people.length) {
      // "daughter, 6" already says the age: do not repeat it.
      const said = (p, n) => p[n] !== undefined && !(n === "age" && new RegExp(`\\b${p.age}\\b`).test(p.who));
      parts.push(`People: ${people.map((p) => [p.who, ...f.person.filter((n) => said(p, n)).map((n) => SAY[n](p[n]))].join(", ")).join("; ")}.`);
    }
    const shared = [...Object.keys(household), ...new Set(people.flatMap((p) => Object.keys(p).filter((k) => k !== "who")))];
    const known = Haqdaar.knownFields();
    const kept = known.filter((n) => !shared.includes(n) && !f.household.includes(n) && !f.person.includes(n));
    const missing = [...f.household.filter((n) => household[n] === undefined),
      ...f.person.filter((n) => people.some((p) => p[n] === undefined))];
    const text = parts.length ? `Check this family: ${parts.join(" ")}` : "";
    return { facts: { household, ...(f.person.length ? { people } : {}) }, text, shared, kept, missing: [...new Set(missing)] };
  }

  /** The facts given anywhere on the card. */
  static knownFields() {
    const known = new Set(Object.keys(Haqdaar.card.household));
    for (const p of Haqdaar.card.people) for (const k of Object.keys(p)) if (k !== "who") known.add(k);
    return [...known];
  }

  /**
   * The card and, for each desk, the request to send it.
   *
   * :return: Plain JSON data.
   */
  static state() {
    return {
      version: Haqdaar.version,
      household: { ...Haqdaar.card.household },
      people: Haqdaar.card.people.map((p) => ({ ...p })),
      desks: Haqdaar.config.desks.map((d) => {
        const p = Haqdaar.packet(d.id);
        return {
          desk: d.id,
          name: d.name,
          covers: d.covers,
          tool: d.tool,
          page: d.page,
          request: p.text || "Nothing to check yet: the card has none of the facts this desk reads.",
          ready: !!p.text,
          still_unknown: p.missing.map((n) => FIELDS[n].label),
          answered: !!Haqdaar.answers[d.id],
        };
      }),
    };
  }

  /**
   * Merge facts into the card. A person is matched by "who"; a new "who" adds a person.
   *
   * :param args: {household, people, remove}.
   * :return: The new state, as for get_household.
   */
  static setHousehold(args) {
    const card = Haqdaar.card;
    Object.assign(card.household, args.household || {});
    for (const who of args.remove || []) {
      card.people = card.people.filter((p) => p.who.toLowerCase() !== who.toLowerCase());
    }
    for (const person of args.people || []) {
      const found = card.people.find((p) => p.who.toLowerCase() === person.who.toLowerCase());
      if (found) Object.assign(found, person);
      else card.people.push({ ...person });
    }
    if ((args.people || []).length) {
      const named = new Set(args.people.map((p) => p.who.toLowerCase()));
      card.people = card.people.filter((p) => named.has(p.who.toLowerCase()) || Object.keys(p).some((k) => k !== "who"));
    }
    if (!card.people.length) card.people.push({ who: "me" });
    Haqdaar.changed(true);
    return Haqdaar.state();
  }

  /**
   * Run every desk's published rules on this page, without AI.
   */
  static checkAll() {
    for (const d of Haqdaar.config.desks) {
      Haqdaar.answers[d.id] = { by: "page", check: checkDesk(Haqdaar.desks[d.id], Haqdaar.packet(d.id).facts), agent: [], mismatches: [] };
    }
    Haqdaar.render();
  }

  /**
   * Record the verdicts a desk's agent reported, and check each against that desk's rules.
   *
   * :param args: {desk, results: [{scheme, who, verdict}]}.
   * :return: {ok, desk, matched, mismatches, not_found}.
   */
  static recordAnswer(args) {
    const desk = Haqdaar.desks[args.desk];
    if (!desk) return { ok: false, reason: `No desk "${args.desk}".` };
    const check = checkDesk(desk, Haqdaar.packet(args.desk).facts);
    const norm = (s) => String(s || "").trim().toLowerCase();
    const mismatches = [];
    const notFound = [];
    let matched = 0;
    for (const r of args.results || []) {
      const scheme = Haqdaar.matchScheme(desk, r.scheme);
      const local = scheme && check.results.find((x) => x.scheme === scheme.id
        && (x.who === "household" || norm(x.who) === norm(r.who) || !r.who));
      if (!local) {
        notFound.push(`${r.scheme} for ${r.who || "?"}`);
      } else if (local.verdict === r.verdict) {
        matched += 1;
      } else {
        mismatches.push({ scheme: local.short, who: local.who, desk_agent_said: r.verdict, published_rules_say: local.verdict, why: local.why });
      }
    }
    Haqdaar.answers[args.desk] = { by: "agent", check, agent: args.results || [], mismatches };
    Haqdaar.render();
    return {
      ok: true,
      desk: desk.name,
      matched,
      mismatches,
      not_found: notFound,
      note: mismatches.length
        ? "Some verdicts differ from the desk's published rules. Tell the visitor the published rules' verdict, shown on the page."
        : "Every verdict that names a scheme matches the desk's published rules. The board on the page shows every verdict.",
    };
  }

  /**
   * Find the scheme a desk's agent meant, from the name it used.
   *
   * :param desk: The desk's rules.
   * :param said: The scheme name as reported, such as "Ayushman Vay Vandana card (70+)".
   * :return: The scheme, or undefined.
   */
  static matchScheme(desk, said) {
    const words = (s) => new Set(String(s || "").toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 2 && !["scheme", "the", "and", "for", "card", "yojana", "pradhan", "mantri"].includes(w)));
    const asked = words(said);
    let best;
    let bestScore = 0;
    for (const s of desk.schemes) {
      const mine = words(`${s.id} ${s.short} ${s.name}`);
      let score = 0;
      for (const w of asked) if (mine.has(w)) score += 1;
      if (asked.has(s.id)) score += 5;
      if (score > bestScore) {
        best = s;
        bestScore = score;
      }
    }
    return best;
  }

  /**
   * The card changed: forget answers that used the old facts and redraw.
   *
   * :param formToo: Redraw the form as well (the change came from the assistant).
   */
  static changed(formToo = false) {
    Haqdaar.version += 1;
    Haqdaar.answers = {};
    if (formToo) Haqdaar.renderForm();
    Haqdaar.render();
  }

  // ---- drawing -----------------------------------------------------------------------

  /** One form control for a fact. */
  static control(name, value, key) {
    const field = FIELDS[name];
    const id = `${key}-${name}`;
    let input;
    if (field.type === "integer") {
      input = h("input", { id, "data-field": name, type: "number", min: field.minimum, max: field.maximum, inputmode: "numeric", value: value ?? "", class: value !== undefined ? "known" : null, placeholder: "Not sure" });
    } else {
      const options = field.type === "boolean"
        ? [["", "Not sure"], ["true", "Yes"], ["false", "No"]]
        : [["", "Not sure"], ...field.enum.map((v) => [v, v[0].toUpperCase() + v.slice(1)])];
      input = h("select", { id, "data-field": name, class: value !== undefined ? "known" : null },
        options.map(([v, label]) => h("option", { value: v, selected: String(value ?? "") === v }, label)));
    }
    return h("label", { for: id, class: "field" }, h("span", {}, field.label), input);
  }

  /** Draw the family card from Haqdaar.card. */
  static renderForm() {
    const form = document.querySelector("#family-form");
    const fields = Haqdaar.allFields();
    const people = Haqdaar.card.people.map((p, i) => {
      const remove = h("button", { type: "button", class: "link", "data-remove": i }, "Remove");
      return h("fieldset", { class: "person", "data-index": i },
        h("legend", {}, p.who || `Person ${i + 1}`),
        h("label", { class: "field" }, h("span", {}, "Who (a relation, never a name)"),
          h("input", { "data-field": "who", value: p.who, maxlength: 40 })),
        fields.person.map((n) => Haqdaar.control(n, p[n], `p${i}`)), remove);
    });
    form.replaceChildren(
      h("fieldset", { class: "household" }, h("legend", {}, "Household"),
        fields.household.map((n) => Haqdaar.control(n, Haqdaar.card.household[n], "household"))),
      ...people,
      h("div", { class: "form-actions" },
        h("button", { type: "button", class: "secondary", id: "add-person" }, "+ Add a person"),
        h("button", { type: "button", class: "secondary", id: "sample" }, "Try a sample family"),
        h("span", { class: "spacer" }),
        h("button", { type: "submit" }, "Check all four desks")));
  }

  /** Read the family card back from the form. */
  static readForm() {
    const form = document.querySelector("#family-form");
    const read = (el) => {
      const name = el.dataset.field;
      if (el.value === "") return undefined;
      if (name === "who") return el.value.trim().slice(0, 40) || undefined;
      const type = FIELDS[name].type;
      if (type === "integer") return Number.parseInt(el.value, 10);
      if (type === "boolean") return el.value === "true";
      return el.value;
    };
    const household = {};
    for (const el of form.querySelectorAll("fieldset.household [data-field]")) {
      const v = read(el);
      if (v !== undefined) household[el.dataset.field] = v;
    }
    const people = [...form.querySelectorAll("fieldset.person")].map((row, i) => {
      const p = {};
      for (const el of row.querySelectorAll("[data-field]")) {
        const v = read(el);
        if (v !== undefined) p[el.dataset.field] = v;
      }
      p.who ||= `person ${i + 1}`;
      return p;
    });
    Haqdaar.card = { household, people: people.length ? people : [{ who: "me" }] };
  }

  /** Draw the board and the receipt. */
  static render() {
    Haqdaar.renderBoard();
    Haqdaar.renderReceipt();
  }

  /** The desks' board: one card per desk with its verdicts. */
  static renderBoard() {
    const board = document.querySelector("#board");
    if (!board) return;
    let eligible = 0;
    let asked = 0;
    const cards = Haqdaar.config.desks.map((d) => {
      const answer = Haqdaar.answers[d.id];
      const live = Haqdaar.live[d.id];
      const results = answer ? [...answer.check.results].sort((a, b) => VERDICT_ORDER[a.verdict] - VERDICT_ORDER[b.verdict]) : [];
      if (answer) asked += 1;
      eligible += results.filter((r) => r.verdict === "eligible").length;
      const shown = results.filter((r) => r.verdict !== "not_eligible");
      const hidden = results.filter((r) => r.verdict === "not_eligible");
      let status;
      if (!answer) status = h("p", { class: "status" }, "Not asked yet.");
      else if (answer.by === "page") status = h("p", { class: "status page" }, "Checked here with the desk's published rules, no AI.");
      else if (answer.mismatches.length) status = h("p", { class: "status warn" }, `The desk's agent answered; ${answer.mismatches.length} verdict(s) differed from its published rules, so the board shows the rules' verdict.`);
      else status = h("p", { class: "status ok" }, `The desk's own agent answered. All ${answer.agent.length} verdict(s) match its published rules.`);
      return h("article", { class: "card desk-card" },
        h("header", {},
          h("img", { src: d.icon, alt: "", width: 64, height: 64 }),
          h("h3", {}, h("a", { href: d.page, target: "_blank", rel: "noopener" }, d.name)),
          h("p", { class: "desk-meta" }, d.covers),
          h("p", { class: "desk-meta host" }, new URL(d.page).host, " · ",
            live === true ? h("span", { class: "live" }, "live rules verified") : live === false ? "live rules changed: using the live copy" : `rules as of ${Haqdaar.desks[d.id].rules_as_of}`)),
        status,
        shown.length ? h("ul", { class: "results" }, shown.map((r) => Haqdaar.resultItem(r))) : null,
        hidden.length ? h("details", {}, h("summary", {}, `Not eligible (${hidden.length})`),
          h("ul", {}, hidden.map((r) => h("li", {}, h("strong", {}, r.short), `${r.who === "household" ? "" : ` for ${r.who}`}: ${r.why.join(" ")}`)))) : null);
    });
    const all = Object.values(Haqdaar.answers).flatMap((a) => a.check.results);
    const count = (v) => all.filter((r) => r.verdict === v).length;
    const head = asked
      ? h("div", { class: "board-summary" },
        h("span", { class: "big" }, `${eligible} scheme${eligible === 1 ? "" : "s"}`, h("small", {}, `this family looks eligible for, from ${asked} desk${asked === 1 ? "" : "s"}`)),
        h("span", { class: "tally" },
          h("span", { class: "badge t-ok" }, `${eligible} eligible`),
          count("need_info") ? h("span", { class: "badge t-ask" }, `${count("need_info")} need a fact`) : null,
          count("check") ? h("span", { class: "badge t-chk" }, `${count("check")} to check on a list`) : null))
      : h("div", { class: "card board-empty" }, h("img", { src: "art/step_desk.svg", alt: "" }),
        h("p", {}, "No desk has been asked yet. Fill in the family card and press ", h("strong", {}, "Check all four desks"), ", try a sample family, or tell the assistant about your family."));
    board.replaceChildren(head, h("div", { class: "desk-grid" }, cards));
  }

  /** One verdict line. */
  static resultItem(r) {
    return h("li", { class: `result ${r.verdict}` },
      h("span", { class: "badge" }, VERDICT_LABEL[r.verdict]),
      h("strong", {}, r.short), r.who === "household" ? " · whole family" : ` · ${r.who}`,
      r.verdict === "eligible" && r.benefit ? h("div", { class: "benefit" }, r.benefit) : null,
      r.verdict === "check" ? h("div", { class: "why" }, r.why.join(" ")) : null,
      r.questions.length ? h("div", { class: "why" }, r.questions.map((q) => q.question).join(" ")) : null,
      r.verdict === "eligible" ? h("div", { class: "links" }, h("a", { href: r.apply.url, target: "_blank", rel: "noopener" }, "Where to apply"), " · ",
        h("a", { href: r.source, target: "_blank", rel: "noopener" }, "Official rule")) : null);
  }

  /** The privacy receipt: per desk, what it gets and what it never sees. */
  static renderReceipt() {
    const table = document.querySelector("#receipt");
    if (!table) return;
    const rows = Haqdaar.config.desks.map((d) => {
      const p = Haqdaar.packet(d.id);
      const told = p.text ? p.text.replace(/^Check this family: /, "") : "";
      return h("tr", {},
        h("th", { scope: "row" }, h("span", {}, h("img", { src: d.icon, alt: "" }), d.name)),
        h("td", { "data-label": "What it is told" }, p.shared.length
          ? [h("div", { class: "chips" }, p.shared.map((n) => h("span", { class: "chip told", title: FIELDS[n].label }, SHORT[n] || FIELDS[n].label))),
            h("p", { class: "told-text" }, `“${told}”`)]
          : h("span", { class: "none" }, "Nothing yet")),
        h("td", { "data-label": "What it never sees" }, p.kept.length
          ? h("div", { class: "chips" }, p.kept.map((n) => h("span", { class: "chip kept", title: FIELDS[n].label }, SHORT[n] || FIELDS[n].label)))
          : h("span", { class: "none" }, "—")));
    });
    table.replaceChildren(
      h("thead", {}, h("tr", {}, h("th", {}, "Desk"), h("th", {}, "What it is told"), h("th", {}, "What it never sees"))),
      h("tbody", {}, rows));
  }

  /** A sample family for a first look: three generations, one farm. */
  static SAMPLE = {
    household: { bpl: true, cultivable_land_in_family_name: true, any_member_income_tax_last_year: false, any_member_govt_employee: false, any_member_pension_10k: false, any_member_practising_professional: false, any_member_constitutional_post: false, ssy_accounts_open: 0 },
    people: [
      { who: "me", age: 34, sex: "male", has_bank_account: true, income_tax_payer_ever: false, disability_percent: 0 },
      { who: "mother", age: 66, sex: "female", widowed: true, disability_percent: 0 },
      { who: "grandfather", age: 81, sex: "male", widowed: true, disability_percent: 0 },
      { who: "daughter", age: 7, sex: "female" },
    ],
  };

  /** Fill the card with the sample family and run every desk's rules. */
  static trySample() {
    Haqdaar.card = structuredClone(Haqdaar.SAMPLE);
    Haqdaar.renderForm();
    Haqdaar.changed(false);
    Haqdaar.checkAll();
  }

  /** Wire the form and draw everything. */
  static async start() {
    await Haqdaar.load();
    Haqdaar.renderForm();
    Haqdaar.render();
    const form = document.querySelector("#family-form");
    form.addEventListener("change", () => {
      Haqdaar.readForm();
      Haqdaar.changed(false);
    });
    form.addEventListener("click", (event) => {
      const t = event.target;
      if (t.id === "sample") {
        Haqdaar.trySample();
        document.querySelector("#desks")?.scrollIntoView({ behavior: "smooth" });
      } else if (t.id === "add-person") {
        Haqdaar.readForm();
        Haqdaar.card.people.push({ who: `person ${Haqdaar.card.people.length + 1}` });
        Haqdaar.renderForm();
        Haqdaar.changed(false);
      } else if (t.dataset?.remove !== undefined) {
        Haqdaar.readForm();
        Haqdaar.card.people.splice(Number(t.dataset.remove), 1);
        if (!Haqdaar.card.people.length) Haqdaar.card.people.push({ who: "me" });
        Haqdaar.renderForm();
        Haqdaar.changed(false);
      }
    });
    if (location.hash === "#sample") Haqdaar.trySample();
    for (const el of document.querySelectorAll("[data-sample]")) {
      el.addEventListener("click", (event) => {
        event.preventDefault();
        Haqdaar.trySample();
        document.querySelector("#desks")?.scrollIntoView({ behavior: "smooth" });
      });
    }
    for (const el of document.querySelectorAll("[data-say]")) {
      el.addEventListener("click", () => {
        const input = document.querySelector("#ns-input");
        if (!input) return;
        input.value = el.dataset.say;
        input.dispatchEvent(new Event("input", { bubbles: true }));
        document.querySelector("#ns-send")?.click();
        document.querySelector(".assistant-shell")?.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    }
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      Haqdaar.readForm();
      Haqdaar.checkAll();
      document.querySelector("#desks")?.scrollIntoView({ behavior: "smooth" });
    });
  }
}

if (typeof document !== "undefined" && document.querySelector("#family-form")) {
  await Haqdaar.start();
}
