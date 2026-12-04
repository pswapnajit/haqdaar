// The desk's two reads, offered to this page's assistant as website_* tools. Both run the
// desk's published rules through the page's own DeskPage methods. They change nothing.
import { DeskPage } from "./desk-page.js";
import { inputSchema } from "./kit/rules.js";

/**
 * Describes the desk's reads, for this page and for the bridge.
 */
export class DeskActions {
  /**
   * The check: the desk's rules run on the facts given, and nothing else.
   *
   * :param desk: The rules document, for the input schema.
   * :param extra: Fields to add, such as the bridge's availability and callers.
   * :return: The action definition.
   */
  static checkAction(desk, extra = {}) {
    return {
      name: "check_eligibility",
      description: `Run the ${desk.name}'s published rules for one family. Pass only the facts the visitor or the calling assistant gave; leave out anything not known, and the result asks for it. Never pass names or ID numbers: "who" is a relation such as "mother". Returns, for each scheme and person, the verdict (eligible, not_eligible, need_info or check), the reasons, the questions to ask, the benefit, documents, where to apply and the official source. Changes nothing.`,
      effect: "read",
      inputSchema: inputSchema(desk),
      execute: (args) => DeskPage.check(args),
      ...extra,
    };
  }

  /**
   * The desk's summary: its schemes, benefits, rules in words, links, and the facts its
   * check reads.
   *
   * :param desk: The rules document.
   * :param extra: Fields to add, such as the bridge's availability and callers.
   * :return: The action definition.
   */
  static infoAction(desk, extra = {}) {
    return {
      name: "get_desk_info",
      description: `Read the ${desk.name}'s schemes: what each gives, who qualifies in plain words, where to apply, the official source, and which facts check_eligibility reads. Call it before answering a general question about the schemes. Changes nothing.`,
      effect: "read",
      inputSchema: { type: "object", properties: {}, additionalProperties: false },
      execute: () => DeskPage.info(),
      ...extra,
    };
  }
}

/**
 * Register the desk's reads for this page's assistant.
 *
 * :param actions: The runtime registry facade with a register(definition) method.
 */
export async function registerActions(actions) {
  const desk = await DeskPage.load();
  actions.register(DeskActions.checkAction(desk));
  actions.register(DeskActions.infoAction(desk));
}
