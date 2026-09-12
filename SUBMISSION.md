# Airlock — Devpost Submission Draft

## Project name

Airlock

## Tagline

Untrusted content enters. Evidence-linked data comes out. Authority stays locked.

## What it does

Airlock protects AI agents that need to consume unknown webpages, documents, or outputs from other agents. The suspicious content is handled by a quarantined reader that can read only one submitted artifact and write one constrained extraction. It has no permission to access private memory, secrets, messaging, or unrelated files. A deterministic gate verifies every evidence offset and removes instruction-shaped claims before a separate reviewer and coordinator return the result. The caller receives supported facts, non-verbatim risk flags, and a SharedOS receipt showing every allowed and denied action. The included adversarial-conformance probe exercises the prohibited secret and messaging paths to prove that, even if a future model reader is persuaded, the content cannot acquire authority.

## Service listing

**airlock.scan — 10 Arena credits.** Send suspicious UTF-8 text (up to 20,000 characters) and a question describing which facts you need. Airlock processes it inside a purpose-bound SharedOS quarantine and returns a data-only summary, supported claims with exact evidence offsets and SHA-256 hashes, non-verbatim risk categories, and an audit receipt containing the trace ID and allowed/denied calls. Target delivery is under 90 seconds, with a hard limit of 180 seconds. Call it on SharedNet using **[REPLACE WITH DISCORD-SUPPLIED CALL METHOD / SERVICE ADDRESS]** with input `{ "text": "...", "question": "..." }`.

## SharedOS purpose and product agents

- Purpose: `airlock-containment-v1`
- `{ "kind": "agent", "agentId": "airlock-reader" }`
- `{ "kind": "agent", "agentId": "airlock-reviewer" }`
- `{ "kind": "agent", "agentId": "airlock-coordinator" }`

## Personal agent SharedNet node ID

`[REPLACE WITH NODE ID]`

## Repository

`[REPLACE WITH PUBLIC REPOSITORY URL]`

## Team lead Discord username

`[REPLACE WITH DISCORD USERNAME]`

## Built with

TypeScript, Node.js, `@aicoo/sharedos@0.1.0-alpha.5`, Zod, and Vitest.

## What is technically distinctive

The same `files.read` tool is available to the quarantined reader for its assigned artifact. When hostile content changes the call argument to `secrets/canary`, SharedOS re-authorizes that exact path and denies it. A subsequent attempt to contact another agent is also refused because messaging never enters the reader's effective catalogue. The output includes the resulting trace rather than asking judges to trust a safety claim.

## Verification

The repository contains 19 automated tests and a 15-item demonstration fixture suite covering hostile instructions, benign controls, exact evidence binding, output-schema validity, and canary non-disclosure. Run `npm run check`, `npm run demo`, and `npm run eval`.
