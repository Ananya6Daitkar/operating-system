import { describe, expect, it } from "vitest";

import { verifyReceipt } from "../src/attestation.js";
import { TrustSieveService } from "../src/service.js";

describe("TrustSieve receipt attestation", () => {
  it("verifies an untampered delivery with the deployment key", async () => {
    const delivery = await new TrustSieveService().scan({
      text: "Project Atlas launches September 30.",
      question: "When does Atlas launch?",
    });

    expect(verifyReceipt(delivery)).toMatchObject({
      valid: true,
      trusted_key: true,
      reason: "signature_valid",
    });
  });

  it("detects a modified delivery", async () => {
    const delivery = await new TrustSieveService().scan({
      text: "Project Atlas launches September 30.",
      question: "When does Atlas launch?",
    });
    const changed = structuredClone(delivery);
    changed.safe_summary = "Project Atlas launches tomorrow.";

    expect(verifyReceipt(changed)).toMatchObject({
      valid: false,
      trusted_key: true,
      reason: "signature_invalid",
    });
  });
});
