// The reads this desk shares with every other agent site, through its action bridge.
//
// When another site's assistant asks this desk, the visitor's browser loads the bridge in
// a hidden frame on this desk's origin and runs these reads there, with the desk's own
// code and published rules. The facts arrive from the visitor's own page and the answer
// goes back to it. This desk has no server: nothing is sent anywhere or stored.
//
// Both reads share with every site ("*"): they return only what the public rules compute
// from the facts the caller passes, and nothing about any other visitor.
import { DeskPage } from "../desk-page.js";
import { DeskActions } from "../site-actions.js";

/**
 * Register the shared reads.
 *
 * :param actions: The runtime registry facade with a register(definition) method.
 */
export async function registerActions(actions) {
  const desk = await DeskPage.load();
  const shared = { availability: "bridge", callerOrigins: ["*"] };
  actions.register(DeskActions.checkAction(desk, shared));
  actions.register(DeskActions.infoAction(desk, shared));
}
