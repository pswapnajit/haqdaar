// A department desk's page: the schemes, their rules in plain words, and a form that runs
// the published rules for a family, with no AI. The assistant's actions call the same
// methods, so the page and the agents share one set of rules.
import { FIELDS } from "./kit/fields.js";
import { checkDesk, deskFields, inputSchema } from "./kit/rules.js";

const VERDICT_LABEL = {
  eligible: "Eligible",
  not_eligible: "Not eligible",
  need_info: "Need one more fact",
  check: "Check on the official list",
};

/**
 * Build an element with attributes and children. Text children become text nodes, so no
 * value from the rules or the form is ever parsed as HTML.
 *
 * :param tag: The tag name.
 * :param attrs: Attributes; "class" sets the class name.
 * :param children: Strings, elements, or nested arrays of them.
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

/**
 * The desk's rules and the page that shows them.
 */
export class DeskPage {
  /** The desk's published rules document, loaded once. */
  static desk = null;

  /**
   * Load the desk's published rules from this site.
   *
   * :return: A promise of the rules document.
   */
  static async load() {
    if (!DeskPage.desk) {
      const response = await fetch(new URL("./desk.json", import.meta.url));
      if (!response.ok) throw new Error(`desk.json answered ${response.status}.`);
      DeskPage.desk = await response.json();
    }
    return DeskPage.desk;
  }

  /**
   * Run the desk's rules for a household. This is what the form, the page's assistant
   * and other sites' agents (through the bridge) all call.
   *
   * :param input: {household, people}, as the desk's input schema allows.
   * :return: A promise of the desk's answer.
   */
  static async check(input) {
    return checkDesk(await DeskPage.load(), input);
  }

  /**
   * Summarise the desk for an agent: the schemes, what each gives, where to apply, and
   * which facts the check reads.
   *
   * :return: A promise of the summary.
   */
  static async info() {
    const desk = await DeskPage.load();
    return {
      desk: desk.name,
      department: desk.department,
      rules_as_of: desk.rules_as_of,
      page: new URL("./", import.meta.url).href,
      rules_file: new URL("./desk.json", import.meta.url).href,
      reads: deskFields(desk),
      note: desk.note,
      schemes: desk.schemes.map((scheme) => ({
        id: scheme.id,
        name: scheme.name,
        short: scheme.short,
        per: scheme.per,
        benefit: (scheme.benefit || []).map((amount) => amount.text),
        rules: [
          ...(scheme.requires || []).map((rule) => rule.fail),
          ...(scheme.excludes || []).map((rule) => rule.reason),
        ],
        apply: scheme.apply,
        source: scheme.source,
      })),
    };
  }

  /**
   * Render the page from the rules: the scheme cards, the check form and the facts it reads.
   */
  static async render() {
    const desk = await DeskPage.load();
    DeskPage.renderSchemes(desk);
    DeskPage.renderForm(desk);
    DeskPage.renderReads(desk);
  }

  /**
   * Render one card per scheme, with its rules in plain words and its official source.
   *
   * :param desk: The rules document.
   */
  static renderSchemes(desk) {
    const list = document.querySelector("#scheme-list");
    list.replaceChildren(...desk.schemes.map((scheme) => h("article", { class: "scheme" },
      h("h3", {}, scheme.short),
      h("p", { class: "scheme-name" }, scheme.name),
      h("p", { class: "benefit" }, (scheme.benefit || []).at(-1)?.text || ""),
      h("details", {},
        h("summary", {}, "Who qualifies, in plain words"),
        h("ul", {},
          (scheme.requires || []).map((rule) => h("li", {}, rule.fail)),
          (scheme.excludes || []).map((rule) => h("li", { class: "exclusion" }, rule.reason)),
          scheme.met_note ? h("li", {}, scheme.met_note) : null)),
      h("p", { class: "links" },
        h("a", { href: scheme.apply.url, rel: "noopener", target: "_blank" }, "Where to apply"),
        " · ",
        h("a", { href: scheme.source, rel: "noopener", target: "_blank" }, "Official rule")))));
  }

  /**
   * Build one form control for a field: a number box, or a select with "Not sure".
   *
   * :param name: The field name.
   * :param prefix: The id prefix, unique per row.
   * :return: The label wrapping the control.
   */
  static control(name, prefix) {
    const field = FIELDS[name];
    const id = `${prefix}-${name}`;
    let input;
    if (field.type === "integer") {
      input = h("input", { id, name, type: "number", min: field.minimum, max: field.maximum, inputmode: "numeric" });
    } else {
      const options = field.type === "boolean" ? [["", "Not sure"], ["true", "Yes"], ["false", "No"]]
        : [["", "Not sure"], ...field.enum.map((value) => [value, value[0].toUpperCase() + value.slice(1)])];
      input = h("select", { id, name }, options.map(([value, label]) => h("option", { value }, label)));
    }
    return h("label", { for: id, class: `field field-${field.type}` }, h("span", {}, field.label), input);
  }

  /**
   * Render the check form: household facts, one row per person, and the result area.
   *
   * :param desk: The rules document.
   */
  static renderForm(desk) {
    const fields = deskFields(desk);
    const form = document.querySelector("#check-form");
    const household = h("fieldset", { class: "household" }, h("legend", {}, "Household"),
      fields.household.map((name) => DeskPage.control(name, "household")));
    const people = h("div", { id: "people" });
    const add = h("button", { type: "button", class: "secondary" }, "+ Add a person");
    add.addEventListener("click", () => DeskPage.addPerson(people, fields.person));
    form.replaceChildren(...[
      fields.household.length ? household : null,
      fields.person.length ? people : null,
      h("div", { class: "form-actions" },
        fields.person.length ? add : null,
        h("span", { class: "spacer" }),
        h("button", { type: "submit" }, "Check eligibility"))].filter(Boolean));
    if (fields.person.length) DeskPage.addPerson(people, fields.person);
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      DeskPage.showAnswer(await DeskPage.check(DeskPage.readForm(form, fields)));
    });
  }

  /**
   * Add one person row to the form.
   *
   * :param people: The rows' container.
   * :param names: The person fields the desk reads.
   */
  static addPerson(people, names) {
    const index = people.children.length + 1;
    const who = h("label", { class: "field" }, h("span", {}, "Who"), h("input", { name: "who", value: index === 1 ? "me" : `person ${index}`, maxlength: 40 }));
    const remove = h("button", { type: "button", class: "link" }, "Remove");
    const row = h("fieldset", { class: "person" }, h("legend", {}, `Person ${index}`), who,
      names.map((name) => DeskPage.control(name, `p${index}`)), remove);
    remove.addEventListener("click", () => row.remove());
    people.append(row);
  }

  /**
   * Read the form into the check's input, leaving out every "Not sure".
   *
   * :param form: The form.
   * :param fields: The desk's person and household fields.
   * :return: {household, people}.
   */
  static readForm(form, fields) {
    const value = (control, name) => {
      if (!control || control.value === "") return undefined;
      const type = FIELDS[name].type;
      if (type === "integer") return Number.parseInt(control.value, 10);
      if (type === "boolean") return control.value === "true";
      return control.value;
    };
    const household = {};
    for (const name of fields.household) {
      const v = value(form.querySelector(`#household-${name}`), name);
      if (v !== undefined) household[name] = v;
    }
    const people = [...form.querySelectorAll("fieldset.person")].map((row) => {
      const person = { who: row.querySelector("[name=who]").value.trim() || "person" };
      for (const name of fields.person) {
        const v = value(row.querySelector(`[name=${name}]`), name);
        if (v !== undefined) person[name] = v;
      }
      return person;
    });
    return fields.person.length ? { household, people } : { household };
  }

  /**
   * Show the desk's answer under the form, eligible first.
   *
   * :param answer: The desk's answer from check().
   */
  static showAnswer(answer) {
    const order = { eligible: 0, check: 1, need_info: 2, not_eligible: 3 };
    const results = [...answer.results].sort((a, b) => order[a.verdict] - order[b.verdict]);
    const eligible = results.filter((r) => r.verdict === "eligible").length;
    document.querySelector("#check-result").replaceChildren(
      h("div", { class: "board-summary" },
        h("span", { class: "big" }, `${eligible} eligible`, h("small", {}, `of ${results.length} checks at this desk`))),
      h("ul", { class: "results" }, results.map((r) => h("li", { class: `result ${r.verdict}` },
        h("span", { class: "badge" }, VERDICT_LABEL[r.verdict]),
        h("strong", {}, r.short), r.who === "household" ? " · whole family" : ` · ${r.who}`,
        r.verdict === "eligible" && r.benefit ? h("div", { class: "benefit" }, r.benefit) : null,
        r.why.length ? h("div", { class: "why" }, r.why.join(" ")) : null,
        r.questions.length ? h("div", { class: "why" }, r.questions.map((q) => q.question).join(" ")) : null,
        r.verdict === "eligible" ? h("div", { class: "links" }, h("a", { href: r.apply.url, target: "_blank", rel: "noopener" }, "Where to apply"), " · ",
          h("a", { href: r.source, target: "_blank", rel: "noopener" }, "Official rule")) : null))),
      h("p", { class: "fine" }, answer.note));
    document.querySelector("#check-result").scrollIntoView({ behavior: "smooth", block: "start" });
  }

  /**
   * List the facts the check reads, and the input schema other sites' agents see.
   *
   * :param desk: The rules document.
   */
  static renderReads(desk) {
    const fields = deskFields(desk);
    document.querySelector("#reads").replaceChildren(
      ...[...fields.household, ...fields.person].map((name) => h("li", {}, FIELDS[name].label)));
    document.querySelector("#schema").textContent = JSON.stringify(inputSchema(desk), null, 2);
  }
}

// Render only in a browser page with the desk's markup. The bridge frame and Node tests
// import this module for check() and info() alone.
if (typeof document !== "undefined" && document.querySelector("#scheme-list")) {
  DeskPage.render().catch((error) => {
    console.error("Could not load the desk's rules", error);
    document.querySelector("#scheme-list").textContent = "The rules could not load. Reload the page to try again.";
  });
}
