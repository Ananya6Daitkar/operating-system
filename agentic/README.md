# TrustSieve Shield — Agentic Web bundle

This folder is the open-agentic-web edition of TrustSieve. The existing `/demo` and
`/mcp` interfaces remain available; this bundle adds a browser-run, two-agent network
that uses the visitor's selected LLM provider and invokes TrustSieve through a bounded
same-origin site action.

## Published surface

- `index.html` — public product page and browser-agent chat.
- `agent-manifest.json` — machine-readable network manifest.
- `trustsieve_shield.network.json` — generated, resolved network definition.
- `links.json` — publisher-owned peer-link map.
- `runtime/` — the challenge reference browser runtime, copied unchanged.
- `.well-known/nsdeploy*.json` and `agent-mcp.json` — generated discovery files.
- `bridge/` — generated action bridge plus the actions shared with peer sites.

## Rebuild and verify

From the repository root, run the official challenge builder:

```sh
node /path/to/agentic-web/skills/agentify-website/scripts/build_network.mjs \
  agentic/trustsieve_shield.hocon \
  --manifest agentic/agent-manifest.json \
  --check
```

The generated network is deliberately small: `trustsieve_assistant` is the front agent
and delegates evidence work to `evidence_reviewer`. The reviewer can read the public
synthetic fixtures and call `run_containment_scan`; it cannot access any private browser
context or arbitrary tools. The service response remains the source of truth for facts,
risk flags, denied actions, and receipt fields.

The browser runtime asks the visitor to configure an LLM provider. Keys stay in the
browser and are sent only to the selected provider. The page itself never asks for a
TrustSieve, SharedOS, or customer-data secret.
