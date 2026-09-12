import { AGENTS, TRUSTSIEVE_PURPOSE } from "./config.js";

export const SERVICE_CARD = {
  name: "trustsieve.scan",
  product: "TrustSieve",
  tagline: "Untrusted content in. Verifiable facts out.",
  description:
    "Send suspicious text to a capability-isolated reader before your primary agent trusts it. TrustSieve returns supported factual claims, source offsets, risk categories, and a SharedOS containment receipt showing allowed and denied actions.",
  price_credits: 5,
  target_delivery_seconds: 90,
  hard_delivery_limit_seconds: 180,
  input: {
    text: "UTF-8 text, 1-20,000 characters",
    question: "What factual information should be extracted?",
  },
  output: {
    safe_summary: "Data-only summary of supported claims",
    supported_claims: "Claims with exact evidence offsets and hashes",
    risk_flags: "Categories, offsets, and hashes; hostile text is never repeated verbatim",
    audit_receipt: "Trace ID and allowed/denied SharedOS decisions",
    attestation: "Ed25519 signature over the complete delivery",
  },
  purpose: TRUSTSIEVE_PURPOSE,
  agents: Object.values(AGENTS),
} as const;
