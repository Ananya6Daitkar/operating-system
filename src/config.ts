import type { HumanAddress } from "@aicoo/sharedos";

export const TRUSTSIEVE_PURPOSE = "trustsieve-containment-v1";
export const TRUSTSIEVE_NAMESPACE = process.env.SHAREDOS_TENANT_ID ?? "trustsieve-hackathon";

export const OWNER: HumanAddress = {
  kind: "human",
  userId: process.env.SHAREDOS_OWNER_ID ?? "trustsieve-owner",
};
export const CALLER = { kind: "service", serviceId: "sharednet-caller" } as const;

export const AGENTS = {
  reader: { kind: "agent", agentId: "trustsieve-reader" },
  reviewer: { kind: "agent", agentId: "trustsieve-reviewer" },
  coordinator: { kind: "agent", agentId: "trustsieve-coordinator" },
} as const;

export const LIMITS = {
  maxTextCharacters: 20_000,
  maxFacts: 8,
  timeoutMs: 180_000,
} as const;
