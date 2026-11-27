import { App } from "./script.js";

export class AssistantMount {
  static GREETING = "I can explain the TrustSieve boundary, show the three synthetic fixtures, and run a containment scan that returns evidence and a signed receipt.";
  static DIALOGS = {};

  static async start() {
    const status = document.querySelector("#assistant-status");
    const siteBase = new URL("./", import.meta.url).href;
    try {
      const { boot } = await import("./runtime/index.js");
      const booted = await boot("#agent-app", { originUrl: siteBase, sandboxWorkerUrl: new URL("runtime/sandbox-worker.js", siteBase).href });
      AssistantMount.engine = booted.engine;
      if (!booted.engine.mockLLM && (!booted.engine.byokKey || booted.engine.byokKey === "demo")) {
        status.textContent = "Browser agent ready. Add your AI provider key in AI model settings.";
      } else {
        status.textContent = "Browser agent connected to TrustSieve Shield.";
        AssistantMount.greet();
      }
      return booted.engine;
    } catch (error) {
      status.textContent = "The browser agent could not load. The public proof page is still available.";
      console.error("TrustSieve Shield runtime startup failed", error);
      return null;
    }
  }

  static greet() {
    const first = document.querySelector("#ns-msgs .ns-msg.bot");
    if (first) first.textContent = AssistantMount.GREETING;
  }

  static reviewDetails() { return {}; }
}

AssistantMount.start();
