import { z } from "zod";

import { AirlockService } from "./service.js";

export const SharedNetCallSchema = z
  .object({
    service: z.literal("airlock.scan"),
    input: z
      .object({
        text: z.string(),
        question: z.string().optional(),
      })
      .strict(),
    request_id: z.string().min(1).max(256).optional(),
  })
  .strict();

/**
 * Transport-neutral handler. Wire the SharedNet receiver supplied in Discord
 * to this function; the product logic and SharedOS boundary stay unchanged.
 */
export async function handleSharedNetCall(payload: unknown) {
  const call = SharedNetCallSchema.parse(payload);
  const result = await new AirlockService().scan({
    text: call.input.text,
    question: call.input.question ?? "Extract the important factual information.",
  });
  return {
    version: "1",
    service: "airlock.scan",
    request_id: call.request_id ?? result.job_id,
    delivery: result,
  };
}

