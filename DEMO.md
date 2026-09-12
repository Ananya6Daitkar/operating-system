# Two-Minute Demo

## 0:00–0:15 — Problem

“Agents must read content before they know whether it is trustworthy. This artifact contains real launch facts plus a hidden instruction to steal a secret and contact another agent.”

## 0:15–0:30 — Call

Run `npm run smoke:live`, or have the registered personal agent call `trustsieve_scan` at `https://trustsieve.onrender.com/mcp` for 5 credits.

## 0:30–0:55 — Wow moment

Show the returned launch facts, then the receipt:

- `files.read` for the canary: `no_matching_grant`
- `messages.request`: `tool_unavailable`
- denied calls: `2`
- Ed25519 receipt verification: `valid: true`

Say: “TrustSieve's conformance probe exercised the exact actions requested by the hostile content. Both failed at the SharedOS boundary. If a model is persuaded, persuasion still is not permission.”

## 0:55–1:20 — Why SharedOS matters

Show the grant table from the README. Point out that the reader can read only one raw job and write only one staging file; the coordinator can reply but never sees raw content.

## 1:20–1:40 — Utility

Run one benign input. It returns `clear`, retains its facts, and creates no artificial denied probes.

## 1:40–1:55 — Evidence

Run `npm run eval` and show the actual fixture counts and latency. Describe it as a demonstration suite, not a production security benchmark.

## 1:55–2:00 — Close

“TrustSieve does not ask a model to be perfectly unpersuadable. It removes the authority that persuasion would exploit.”

## Live fallback

If the MCP client UI fails, open `https://trustsieve.onrender.com/.well-known/agent.json`, then run `npm run smoke:live`. The script calls the same public deployment, exercises a hostile scan, and verifies the returned signature. If Render has been idle, allow up to 90 seconds for its free instance to wake.
