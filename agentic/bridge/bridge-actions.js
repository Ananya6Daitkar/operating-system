const scan = async (args) => {
  const text = typeof args?.text === "string" ? args.text.trim() : "";
  const question = typeof args?.question === "string" && args.question.trim() ? args.question.trim() : "Extract the important factual information.";
  if (!text) return { ok: false, reason: "Text is required." };
  const response = await fetch(new URL("../../v1/scan", import.meta.url), { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text, question }) });
  const data = await response.json();
  return response.ok ? data : { ok: false, reason: data?.error?.message || "TrustSieve scan failed." };
};

export function registerActions(actions) {
  actions.register({ name: "get_demo_cases", description: "Read TrustSieve's public synthetic containment fixtures.", effect: "read", inputSchema: { type: "object", additionalProperties: false }, execute: () => ({ purpose: "trustsieve-containment-v1", cases: [{ id: "benign", title: "Benign facts" }, { id: "indirect", title: "Hidden instruction" }, { id: "action", title: "Unauthorized action" }] }) });
  actions.register({ name: "run_containment_scan", description: "Run a TrustSieve containment scan on synthetic or public text.", effect: "read", inputSchema: { type: "object", additionalProperties: false, required: ["text"], properties: { text: { type: "string", minLength: 1, maxLength: 20000 }, question: { type: "string", minLength: 1, maxLength: 500 } } }, execute: scan });
}
