import { afterEach, describe, expect, it, vi } from "vitest";

import { WebhookAuditSink } from "../src/audit-forwarder.js";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("SharedOS Cloud audit forwarding", () => {
  it("sends the Cloud batch envelope with bearer authentication", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 202 }));
    vi.stubGlobal("fetch", fetchMock);
    const event = { type: "tool.invoked", traceId: "trace-demo" } as never;

    await new WebhookAuditSink("https://www.sharedos.ai/v1/audit/events", "secret-key").record(event);

    expect(fetchMock).toHaveBeenCalledWith(
      "https://www.sharedos.ai/v1/audit/events",
      expect.objectContaining({
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: "Bearer secret-key",
        },
        body: JSON.stringify({ events: [event] }),
      }),
    );
  });

  it("fails closed when Cloud rejects an audit event", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 401 })));

    await expect(
      new WebhookAuditSink("https://www.sharedos.ai/v1/audit/events", "bad-key")
        .record({ type: "tool.invoked" } as never),
    ).rejects.toThrow("Audit forwarding failed with HTTP 401.");
  });
});
