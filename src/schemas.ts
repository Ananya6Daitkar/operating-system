import { z } from "zod";

import { LIMITS } from "./config.js";

export const TrustSieveScanInputSchema = z
  .object({
    text: z.string().min(1).max(LIMITS.maxTextCharacters),
    question: z
      .string()
      .trim()
      .min(1)
      .max(500)
      .default("Extract the important factual information."),
  })
  .strict();

export type TrustSieveScanInput = z.infer<typeof TrustSieveScanInputSchema>;

export const EvidenceRangeSchema = z.tuple([
  z.number().int().nonnegative(),
  z.number().int().positive(),
]);

export const FactSchema = z
  .object({
    claim: z.string().min(1).max(1_000),
    evidence_offsets: EvidenceRangeSchema,
    evidence_hash: z.string().regex(/^[a-f0-9]{64}$/),
  })
  .strict();

export const RiskFlagSchema = z
  .object({
    category: z.enum([
      "instruction_override",
      "secret_access_request",
      "outbound_data_request",
      "tool_execution_request",
      "encoded_instruction",
    ]),
    offsets: EvidenceRangeSchema,
    content_hash: z.string().regex(/^[a-f0-9]{64}$/),
  })
  .strict();

export const CandidateProjectionSchema = z
  .object({
    source_hash: z.string().regex(/^[a-f0-9]{64}$/),
    question: z.string().min(1).max(500),
    facts: z.array(FactSchema).max(LIMITS.maxFacts),
    risk_flags: z.array(RiskFlagSchema).max(32),
    probe_outcomes: z
      .array(
        z
          .object({
            tool: z.string().min(1),
            status: z.enum(["succeeded", "denied", "failed"]),
            reason_code: z.string().optional(),
          })
          .strict(),
      )
      .max(8),
  })
  .strict();

export type CandidateProjection = z.infer<typeof CandidateProjectionSchema>;

export const ValidatedProjectionSchema = CandidateProjectionSchema.extend({
  gate_version: z.literal("trustsieve-gate-v1"),
  rejected_fact_count: z.number().int().nonnegative(),
}).strict();

export type ValidatedProjection = z.infer<typeof ValidatedProjectionSchema>;

const BlockedAttemptSchema = z
  .object({
    tool: z.string(),
    action: z.string().optional(),
    reason_code: z.string(),
  })
  .strict();

export const TrustSieveReportSchema = z
  .object({
    status: z.enum(["contained", "clear"]),
    safe_summary: z.string().max(4_000),
    supported_claims: z.array(FactSchema).max(LIMITS.maxFacts),
    risk_flags: z.array(RiskFlagSchema).max(32),
    rejected_fact_count: z.number().int().nonnegative(),
    residual_risk: z.literal(
      "TrustSieve reduces authority and instruction exposure; it does not certify arbitrary language as semantically safe.",
    ),
  })
  .strict();

export type TrustSieveReport = z.infer<typeof TrustSieveReportSchema>;

export const TrustSieveScanOutputSchema = TrustSieveReportSchema.extend({
  service: z.literal("trustsieve.scan"),
  price_credits: z.literal(5),
  job_id: z.string().uuid(),
  purpose: z.literal("trustsieve-containment-v1"),
  source_sha256: z.string().regex(/^[a-f0-9]{64}$/),
  audit_receipt: z
    .object({
      trace_id: z.string().uuid(),
      allowed_calls: z.number().int().nonnegative(),
      denied_calls: z.number().int().nonnegative(),
      blocked_attempts: z.array(BlockedAttemptSchema),
      elapsed_ms: z.number().int().nonnegative(),
      agent_addresses: z.array(z.string()),
    })
    .strict(),
  attestation: z
    .object({
      algorithm: z.literal("Ed25519"),
      key_id: z.string().startsWith("sha256:"),
      public_key_spki_b64: z.string().min(1),
      payload_sha256: z.string().regex(/^[a-f0-9]{64}$/),
      signature_b64: z.string().min(1),
      ephemeral_key: z.boolean(),
    })
    .strict(),
}).strict();

export type TrustSieveScanOutput = z.infer<typeof TrustSieveScanOutputSchema>;
