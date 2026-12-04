// The Haqdaar page's actions, offered to its assistant as website_* tools. They use the
// same functions as the page's own buttons, so the assistant and the visitor share one
// family card and one board.
import { Haqdaar } from "./front-page.js";
import { FIELDS, fieldSchema } from "./kit/fields.js";

export class FrontActions {
  /** website_get_household: read the card and each desk's request. */
  static getHousehold() {
    return {
      name: "get_household",
      description: "Read the family card on this page, and for each desk: its tool, what it covers, its page link, the exact request to send it (only the facts that desk's rules read, by relation, never names), whether that request is ready, and which of its facts are still unknown. Call it in every turn before asking a desk: the visitor can also edit the card. Changes nothing.",
      effect: "read",
      inputSchema: { type: "object", properties: {}, additionalProperties: false },
      execute: () => Haqdaar.state(),
    };
  }

  /** website_set_household: put the facts the visitor gave on the card. */
  static setHousehold() {
    const fields = Haqdaar.allFields();
    const household = {};
    for (const n of fields.household) household[n] = fieldSchema(n);
    const person = {
      who: { type: "string", minLength: 1, maxLength: 40, description: "The person's relation to the visitor, such as \"me\", \"mother\" or \"daughter, 6\". Never a name." },
    };
    for (const n of fields.person) person[n] = fieldSchema(n);
    return {
      name: "set_household",
      description: `Put facts the visitor stated on the family card, merging with what is there. A person is matched by "who"; a new "who" adds a person. Pass only facts the visitor actually said; never guess, and never pass names, Aadhaar, phone or bank numbers. Facts: ${[...fields.household, ...fields.person].map((n) => FIELDS[n].label).join("; ")}. Returns the card and each desk's request, as get_household does.`,
      effect: "write",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        properties: {
          household: { type: "object", additionalProperties: false, properties: household, description: "Facts about the whole household that the visitor stated." },
          people: {
            type: "array", maxItems: 12,
            items: { type: "object", additionalProperties: false, required: ["who"], properties: person },
            description: "People to add or update, with the facts the visitor stated about each.",
          },
          remove: { type: "array", maxItems: 12, items: { type: "string", maxLength: 40 }, description: "The \"who\" of people to take off the card, only when the visitor asks." },
        },
      },
      execute: (args) => Haqdaar.setHousehold(args),
    };
  }

  /** website_record_desk_answer: show a desk's verdicts on the board, checked again. */
  static recordDeskAnswer() {
    return {
      name: "record_desk_answer",
      description: "After a desk answers, put its verdicts on the page's board. The page checks every verdict again against that desk's published rules and returns which match and which differ; when one differs, tell the visitor the published rules' verdict. Call it once per desk that answered.",
      effect: "write",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["desk", "results"],
        properties: {
          desk: { type: "string", enum: Haqdaar.config.desks.map((d) => d.id), description: "The desk id, from website_get_household." },
          results: {
            type: "array", minItems: 1, maxItems: 40,
            items: {
              type: "object", additionalProperties: false, required: ["scheme", "verdict"],
              properties: {
                scheme: { type: "string", minLength: 1, maxLength: 120, description: "The scheme's short name as the desk gave it, such as \"Old-age pension\"." },
                who: { type: "string", maxLength: 40, description: "Who the verdict is for, as in the request; leave out for a family-wide scheme." },
                verdict: { type: "string", enum: ["eligible", "not_eligible", "need_info", "check"], description: "The desk's verdict." },
              },
            },
          },
        },
      },
      execute: (args) => Haqdaar.recordAnswer(args),
    };
  }
}

/**
 * Register the page's actions with the runtime.
 *
 * :param actions: The runtime registry facade with a register(definition) method.
 */
export async function registerActions(actions) {
  await Haqdaar.load();
  actions.register(FrontActions.getHousehold());
  actions.register(FrontActions.setHousehold());
  actions.register(FrontActions.recordDeskAnswer());
}
