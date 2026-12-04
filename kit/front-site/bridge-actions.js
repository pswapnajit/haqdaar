// Haqdaar's action bridge shares nothing with other sites on purpose: the family card is
// the visitor's, and no other site's assistant may read or change it. Other sites can
// still call Haqdaar's network; it then answers from its instructions only.

/**
 * Register no shared actions.
 *
 * :param actions: The runtime registry facade (unused).
 */
export async function registerActions(actions) {
  void actions;
}
