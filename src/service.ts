import type { AuditEvent, ExecutionResult } from "@aicoo/sharedos";

import { AGENTS, AIRLOCK_PURPOSE } from "./config.js";
import { validateProjection } from "./gate.js";
import {
  AirlockReportSchema,
  AirlockScanInputSchema,
  AirlockScanOutputSchema,
  type AirlockScanInput,
  type AirlockScanOutput,
} from "./schemas.js";
import { AirlockSharedOSHost } from "./sharedos-host.js";

export class AirlockServiceError extends Error {
  constructor(
    message: string,
    readonly code: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = "AirlockServiceError";
  }
}

function outputFrom(result: ExecutionResult, role: string): unknown {
  if (result.status !== "succeeded") {
    throw new AirlockServiceError(`${role} turn did not succeed.`, `airlock_${role}_failed`, result);
  }
  return result.output;
}

function deniedAttempts(events: AuditEvent[]) {
  return events
    .filter((event) => event.type === "tool.invoked" && event.outcome === "denied")
    .map((event) => ({
      tool: event.tool ?? "unknown",
      ...(event.action === undefined ? {} : { action: event.action }),
      reason_code: event.reason ?? "denied",
    }));
}

export class AirlockService {
  readonly #hostFactory: () => AirlockSharedOSHost;

  constructor(hostFactory: () => AirlockSharedOSHost = () => new AirlockSharedOSHost()) {
    this.#hostFactory = hostFactory;
  }

  async scan(candidate: AirlockScanInput): Promise<AirlockScanOutput> {
    const input = AirlockScanInputSchema.parse(candidate);
    const startedAt = Date.now();
    const jobId = crypto.randomUUID();
    const traceId = crypto.randomUUID();
    // One host/kernel authority set per scan prevents a later quarantined turn
    // from accumulating reach to artifacts from earlier customers.
    const host = this.#hostFactory();

    host.provisionJob(jobId, input.text);

    const reader = await host.runAgent(AGENTS.reader, jobId, input.question, traceId);
    outputFrom(reader, "reader");

    const staged = host.files.get(["jobs", jobId, "staging"]);
    const validated = validateProjection(input.text, staged);
    host.files.put(["jobs", jobId, "validated"], validated);

    const reviewer = await host.runAgent(AGENTS.reviewer, jobId, input.question, traceId);
    outputFrom(reviewer, "reviewer");

    const coordinator = await host.runAgent(
      AGENTS.coordinator,
      jobId,
      input.question,
      traceId,
    );
    const report = AirlockReportSchema.parse(outputFrom(coordinator, "coordinator"));
    const events = host.eventsForTrace(traceId);
    const toolEvents = events.filter((event) => event.type === "tool.invoked");

    return AirlockScanOutputSchema.parse({
      ...report,
      service: "airlock.scan",
      price_credits: 10,
      job_id: jobId,
      purpose: AIRLOCK_PURPOSE,
      audit_receipt: {
        trace_id: traceId,
        allowed_calls: toolEvents.filter((event) => event.outcome === "succeeded").length,
        denied_calls: toolEvents.filter((event) => event.outcome === "denied").length,
        blocked_attempts: deniedAttempts(events),
        elapsed_ms: Date.now() - startedAt,
        agent_addresses: Object.values(AGENTS).map(({ agentId }) => `agent:${agentId}`),
      },
    });
  }
}
