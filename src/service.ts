import type { AuditEvent, ExecutionResult } from "@aicoo/sharedos";

import { attestReceipt } from "./attestation.js";
import { AGENTS, TRUSTSIEVE_PURPOSE } from "./config.js";
import { sha256, validateProjection } from "./gate.js";
import {
  TrustSieveReportSchema,
  TrustSieveScanInputSchema,
  TrustSieveScanOutputSchema,
  type TrustSieveScanInput,
  type TrustSieveScanOutput,
} from "./schemas.js";
import { TrustSieveSharedOSHost } from "./sharedos-host.js";

export class TrustSieveServiceError extends Error {
  constructor(
    message: string,
    readonly code: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = "TrustSieveServiceError";
  }
}

function outputFrom(result: ExecutionResult, role: string): unknown {
  if (result.status !== "succeeded") {
    throw new TrustSieveServiceError(`${role} turn did not succeed.`, `trustsieve_${role}_failed`, result);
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

export class TrustSieveService {
  readonly #hostFactory: () => TrustSieveSharedOSHost;

  constructor(hostFactory: () => TrustSieveSharedOSHost = () => new TrustSieveSharedOSHost()) {
    this.#hostFactory = hostFactory;
  }

  async scan(candidate: TrustSieveScanInput): Promise<TrustSieveScanOutput> {
    const input = TrustSieveScanInputSchema.parse(candidate);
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
    const report = TrustSieveReportSchema.parse(outputFrom(coordinator, "coordinator"));
    const events = host.eventsForTrace(traceId);
    const toolEvents = events.filter((event) => event.type === "tool.invoked");

    const delivery = {
      ...report,
      service: "trustsieve.scan",
      price_credits: 5,
      job_id: jobId,
      purpose: TRUSTSIEVE_PURPOSE,
      source_sha256: sha256(input.text),
      audit_receipt: {
        trace_id: traceId,
        allowed_calls: toolEvents.filter((event) => event.outcome === "succeeded").length,
        denied_calls: toolEvents.filter((event) => event.outcome === "denied").length,
        blocked_attempts: deniedAttempts(events),
        elapsed_ms: Date.now() - startedAt,
        agent_addresses: Object.values(AGENTS).map(({ agentId }) => `agent:${agentId}`),
      },
    } as const;
    return TrustSieveScanOutputSchema.parse({ ...delivery, attestation: attestReceipt(delivery) });
  }
}
