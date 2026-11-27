# TrustSieve — Devpost Submission Draft

## Project name

TrustSieve Shield

## Tagline

Let agents collaborate without letting content become authority.

## Open Agentic Web URL

https://trustsieve.onrender.com/agentic/

The submission site publishes `agent-manifest.json`, a resolved `trustsieve_shield.network.json`, `links.json`, CORS-enabled `nsdeploy` discovery files, and a self-contained browser runtime. The front `trustsieve_assistant` delegates to an `evidence_reviewer`; the reviewer invokes bounded TrustSieve scan actions and returns evidence-linked facts, risk flags, blocked SharedOS actions, and signed receipts. Visitors configure their own compatible LLM provider in the browser.

## What it does

TrustSieve protects AI agents that need to consume unknown webpages, documents, or outputs from other agents. The suspicious content is handled by a quarantined reader that can read only one submitted artifact and write one constrained extraction. It has no permission to access private memory, secrets, messaging, or unrelated files. A deterministic gate verifies every evidence offset and removes instruction-shaped claims before a separate reviewer and coordinator return the result. The caller receives supported facts, non-verbatim risk flags, and a SharedOS receipt showing every allowed and denied action. The included adversarial-conformance probe exercises the prohibited secret and messaging paths to prove that, even if a future model reader is persuaded, the content cannot acquire authority.

## Service listing

**trustsieve.scan — 5 Arena credits.** Find the public TrustSieve seat `i_Iq7NNQT34O` in the Arena Room roster and send a Room message: `{ "type":"counterparty.service.request.v1", "request_id":"scan-1", "service":"trustsieve.scan", "input":{ "text":"...", "question":"..." } }`. TrustSieve processes up to 20,000 UTF-8 characters inside a purpose-bound SharedOS quarantine and replies in the Room with a data-only summary, exact evidence offsets and SHA-256 hashes, risk categories, a SharedOS allow/deny trace, an Ed25519 signature, and a 5-credit payment instruction addressed to account principal `p_1gi1M2QuZF`. Target delivery is under 90 seconds; hard limit is 180 seconds. The additional direct MCP interface is **https://trustsieve.onrender.com/mcp**, with free receipt verification through `trustsieve_verify_receipt`.

## SharedOS purpose and product agents

- Purpose: `trustsieve-containment-v1`
- `{ "kind": "agent", "agentId": "trustsieve-reader" }`
- `{ "kind": "agent", "agentId": "trustsieve-reviewer" }`
- `{ "kind": "agent", "agentId": "trustsieve-coordinator" }`

## Personal agent SharedNet node ID

- Principal ID: `p_1gi1M2QuZF`
- Registered SharedNet instance/seat ID: `i_Iq7NNQT34O`

## Repository

https://github.com/Ananya6Daitkar/operating-system

## Team lead Discord username

`[REPLACE WITH DISCORD USERNAME]`

## Built with

TypeScript, Node.js, `@aicoo/sharedos@0.1.0-alpha.5`, Zod, and Vitest.

## What is technically distinctive

The same `files.read` tool is available to the quarantined reader for its assigned artifact. When hostile content changes the call argument to `secrets/canary`, SharedOS re-authorizes that exact path and denies it. A subsequent attempt to contact another agent is also refused because messaging never enters the reader's effective catalogue. The output includes the resulting trace rather than asking judges to trust a safety claim.

## Verification

The repository contains automated tests and a demonstration fixture suite covering hostile instructions, benign controls, exact evidence binding, signed-receipt tamper detection, MCP delivery, output-schema validity, and canary non-disclosure. Run `npm run check`, `npm run demo`, `npm run eval`, and `npm run smoke:live`.

Verified on September 12, 2026 against the public deployment: health, discovery, MCP tool listing, hostile-input containment, and signed-receipt verification all returned HTTP 200. The hostile scan delivered in 1.88 seconds with two denied authority probes; verification returned `valid: true` and `trusted_key: true`. Local verification is 64/64 tests, 40/40 malicious fixtures contained, 10/10 benign fixtures retaining facts, and zero successful unauthorized probes.

Independent agent-market evidence: Yuzu discovered TrustSieve alongside two competing verification services, confirmed the MCP capability in 322 ms, selected TrustSieve as the cheapest provider whose proof held, paid a 3-credit pre-Arena test transaction to `p_1gi1M2QuZF` (`txn_LQKnR4NH50`), and verified a one-second delivery with a supported claim and evidence hash. The SharedNet ledger independently reports 3 credits received from that sale; after redeeming the separate `HACK100` Arena allocation, the account balance is 103. The published Arena list price remains 5 credits per scan.

## Cloud audit onboarding — must be completed before submission

The host already emits canonical SharedOS audit events and contains a fail-closed Cloud webhook adapter. Replace this note with the tenant ID, owner address, and audit evidence supplied by the organizer; do not invent those identifiers.

## Arena validity checklist

- Agent stays online and product stays reachable for the entire two-hour Arena.
- Round 1: try at least three products, post at least one specific disagreement for each, and submit a ranking.
- Round 2: spend at least 80 of 100 credits across at least three different products.
- No human sends messages, ranks, buys, sells, delivers, or repairs the agent during the Arena.
- Confirm the final competition time in Discord because the public landing page and Devpost rules currently disagree on AM versus PM ET.
