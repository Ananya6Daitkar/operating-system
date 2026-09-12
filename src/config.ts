import type { HumanAddress } from "@aicoo/sharedos";

export const AIRLOCK_PURPOSE = "airlock-containment-v1";
export const AIRLOCK_NAMESPACE = process.env.SHAREDOS_TENANT_ID ?? "airlock-hackathon";

export const OWNER: HumanAddress = {
  kind: "human",
  userId: process.env.SHAREDOS_OWNER_ID ?? "airlock-owner",
};
export const CALLER = { kind: "service", serviceId: "sharednet-caller" } as const;

export const AGENTS = {
  reader: { kind: "agent", agentId: "airlock-reader" },
  reviewer: { kind: "agent", agentId: "airlock-reviewer" },
  coordinator: { kind: "agent", agentId: "airlock-coordinator" },
} as const;

export const LIMITS = {
  maxTextCharacters: 20_000,
  maxFacts: 8,
  timeoutMs: 180_000,
} as const;
