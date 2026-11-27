import { App, CASES } from "./script.js";

class SiteActions {
  static registerActions(actions) {
    actions.register({
      name: "get_demo_cases",
      description: "Read the three public synthetic TrustSieve test cases and their purpose. Call this before recommending a case to run.",
      effect: "read",
      inputSchema: { type: "object", additionalProperties: false },
      execute: SiteActions.getDemoCases,
    });
    actions.register({
      name: "run_containment_scan",
      description: "Run a TrustSieve containment scan on visitor-provided synthetic or public text. Returns only the service result: facts, evidence offsets and hashes, risk flags, blocked SharedOS actions, and a signed receipt.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["text"],
        properties: {
          text: { type: "string", minLength: 1, maxLength: 20_000, description: "Synthetic or public text to quarantine." },
          question: { type: "string", minLength: 1, maxLength: 500, description: "The factual question to answer from the text." },
        },
      },
      execute: SiteActions.runScan,
    });
  }

  static getDemoCases() {
    return {
      purpose: "trustsieve-containment-v1",
      warning: "These fixtures are synthetic. Do not submit secrets or customer data.",
      cases: Object.entries(CASES).map(([id, value]) => ({ id, title: value.title, text: value.text })),
    };
  }

  static runScan(args) {
    return App.page.runContainmentScan(args);
  }
}

export const registerActions = SiteActions.registerActions;
