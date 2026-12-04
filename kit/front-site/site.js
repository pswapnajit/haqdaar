// Boots the browser runtime in the desk page's assistant section. The desk has no
// irreversible actions, so the runtime's own dialogs and consent cards are enough.

/**
 * Starts the assistant and reports in the status line.
 */
export class AssistantMount {
  /**
   * Boot the runtime and report the result in the status line.
   *
   * :return: The runtime engine, or null when boot failed.
   */
  static async start() {
    const status = document.querySelector("#assistant-status");
    const siteBase = new URL("./", import.meta.url).href;
    try {
      const { boot } = await import("./runtime/index.js");
      const booted = await boot("#agent-app", {
        originUrl: siteBase,
        sandboxWorkerUrl: new URL("runtime/sandbox-worker.js", siteBase).href,
      });
      const engine = booted.engine;
      const needsKey = !engine.mockLLM && !engine.publisherFundedLLM
        && (!engine.byokKey || engine.byokKey === "demo");
      status.textContent = needsKey
        ? "The assistant needs an AI provider. Choose one in AI model settings below."
        : "Assistant ready. It runs in your browser and asks the four desks only with your OK.";
      return engine;
    } catch (error) {
      status.textContent = "The assistant could not load. The check above works without it.";
      console.error("Assistant startup failed", error);
      return null;
    }
  }
}

if (typeof window !== "undefined") {
  await AssistantMount.start();
}
