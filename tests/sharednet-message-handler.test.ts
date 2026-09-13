import { afterEach, describe, expect, it, vi } from "vitest";

import {
  handleRoomBatch,
  parseRoomRequest,
  SHAREDNET_SERVICE_IDENTITY,
} from "../src/sharednet-message-handler.js";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("SharedNet Room message handler", () => {
  it("accepts a structured TrustSieve service request", () => {
    const request = parseRoomRequest({
      id: "msg_example123",
      content: JSON.stringify({
        type: "counterparty.service.request.v1",
        request_id: "arena-1",
        service: "trustsieve.scan",
        input: { text: "Atlas launches September 30.", question: "When?" },
      }),
    });

    expect(request).toEqual({
      requestId: "arena-1",
      input: { text: "Atlas launches September 30.", question: "When?" },
      replyTo: "msg_example123",
    });
  });

  it("accepts the concise human-readable call syntax", () => {
    expect(parseRoomRequest({ id: "msg_example456", content: "@TrustSieve scan: Atlas launches Friday." }))
      .toMatchObject({ input: { text: "Atlas launches Friday." } });
  });

  it("ignores messages for other services", () => {
    expect(parseRoomRequest({ content: '{"service":"another.service","input":{"text":"hello"}}' })).toBeNull();
  });

  it("publishes the correct call and payment addresses", () => {
    expect(SHAREDNET_SERVICE_IDENTITY).toEqual({
      seat: "i_Iq7NNQT34O",
      principal: "p_1gi1M2QuZF",
      priceCredits: 5,
    });
  });

  it("returns a signed delivery and exact ledger payment instruction", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({
      delivery: { receipt: { signature: "signed" }, output: { summary: "Atlas launches Friday." } },
    }), { status: 200, headers: { "content-type": "application/json" } })));

    const reply = await handleRoomBatch({
      messages: [{
        id: "msg_delivery",
        content: JSON.stringify({
          request_id: "arena-delivery-1",
          service: "trustsieve.scan",
          input: { text: "Atlas launches Friday." },
        }),
      }],
    });

    expect(reply).toMatchObject({
      state: "DELIVERED",
      price_credits: 5,
      pay_to: "p_1gi1M2QuZF",
      payment_instruction: "sharednet pay p_1gi1M2QuZF 5 --memo \"trustsieve:arena-delivery-1\" --room",
      delivery: { receipt: { signature: "signed" } },
    });
  });
});
