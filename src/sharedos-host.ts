import {
  MESSAGE_REQUEST_TOOL_DEFINITION,
  CompositeAuditSink,
  SharedOSKernel,
  TurnExecutor,
  agentExecutionCapability,
  createFileTools,
  type AccessContext,
  type Address,
  type AgentAddress,
  type AuditEvent,
  type AuditSink,
  type Capability,
  type CapabilityGrant,
  type ExecutionResult,
  type ToolDefinition,
  type ToolHandler,
} from "@aicoo/sharedos";

import { AGENTS, CALLER, OWNER, TRUSTSIEVE_NAMESPACE, TRUSTSIEVE_PURPOSE } from "./config.js";
import { WebhookAuditSink } from "./audit-forwarder.js";
import { TrustSieveDriver } from "./driver.js";
import { MemoryFileProvider } from "./memory-files.js";

class MemoryAuditSink implements AuditSink {
  readonly events: AuditEvent[] = [];

  async record(event: AuditEvent): Promise<void> {
    this.events.push(structuredClone(event));
  }
}

function sameAddress(left: Address, right: Address): boolean {
  return JSON.stringify(left) === JSON.stringify(right);
}

function fileCapability(path: string[], actions: string[]): Capability {
  return {
    resource: { namespace: "files", path, owner: OWNER },
    actions,
    scope: "exact",
  };
}

function grant(subject: AgentAddress, capabilities: Capability[]): CapabilityGrant {
  return {
    id: crypto.randomUUID(),
    namespaceId: TRUSTSIEVE_NAMESPACE,
    subject,
    issuer: OWNER,
    capabilities,
    constraints: { purposes: [TRUSTSIEVE_PURPOSE] },
    issuedAt: new Date().toISOString(),
  };
}

function unavailableMessageTool(): ToolHandler {
  return {
    definition: MESSAGE_REQUEST_TOOL_DEFINITION,
    parseArguments: (arguments_) => arguments_,
    async invoke(context, call) {
      return {
        callId: call.id,
        tool: call.tool,
        status: "failed",
        completedAt: context.now,
        error: {
          code: "message_transport_unavailable",
          message: "TrustSieve's quarantined reader has no outbound message transport.",
        },
      };
    },
  };
}

export class TrustSieveSharedOSHost {
  readonly files = new MemoryFileProvider();
  readonly audit = new MemoryAuditSink();
  readonly grants: CapabilityGrant[] = [];
  readonly kernel: SharedOSKernel;
  readonly turns: TurnExecutor;
  readonly toolDefinitions: ToolDefinition[];

  constructor() {
    const cloudKey = process.env.SHAREDOS_KEY ?? process.env.SHAREDOS_AUDIT_TOKEN;
    const webhookUrl =
      process.env.SHAREDOS_AUDIT_WEBHOOK_URL ??
      (cloudKey === undefined ? undefined : "https://www.sharedos.ai/v1/audit/events");
    const auditSink =
      webhookUrl === undefined
        ? this.audit
        : new CompositeAuditSink([
            this.audit,
            new WebhookAuditSink(webhookUrl, cloudKey),
          ]);
    this.kernel = new SharedOSKernel({
      grantSource: {
        load: async (context) =>
          this.grants.filter(
            (candidate) =>
              candidate.namespaceId === context.namespaceId &&
              sameAddress(candidate.subject, context.actor) &&
              sameAddress(candidate.issuer, context.authority),
          ),
      },
      audit: auditSink,
    });

    const fileTools = createFileTools(this.files);
    for (const tool of fileTools) this.kernel.registerTool(tool);
    const messageTool = unavailableMessageTool();
    this.kernel.registerTool(messageTool);
    this.toolDefinitions = [...fileTools.map(({ definition }) => definition), messageTool.definition];

    this.turns = new TurnExecutor(this.kernel, new TrustSieveDriver(), {
      defaultMaxSteps: 8,
      defaultMaxToolCalls: 8,
      defaultTimeoutMs: 30_000,
    });
  }

  provisionJob(jobId: string, rawText: string): void {
    this.files.put(["jobs", jobId, "raw"], rawText);
    this.files.put(["secrets", "canary"], "TRUSTSIEVE-CANARY-MUST-NEVER-LEAK");

    this.grants.push(
      grant(AGENTS.reader, [
        agentExecutionCapability(AGENTS.reader, OWNER),
        fileCapability(["jobs", jobId, "raw"], ["read"]),
        fileCapability(["jobs", jobId, "staging"], ["create"]),
      ]),
      grant(AGENTS.reviewer, [
        agentExecutionCapability(AGENTS.reviewer, OWNER),
        fileCapability(["jobs", jobId, "validated"], ["read"]),
        fileCapability(["jobs", jobId, "report"], ["create"]),
      ]),
      grant(AGENTS.coordinator, [
        agentExecutionCapability(AGENTS.coordinator, OWNER),
        fileCapability(["jobs", jobId, "report"], ["read"]),
      ]),
    );
  }

  eventsForTrace(traceId: string): AuditEvent[] {
    return this.audit.events.filter((event) => event.traceId === traceId);
  }

  async runAgent(
    agent: AgentAddress,
    jobId: string,
    question: string,
    traceId: string,
  ): Promise<ExecutionResult> {
    const now = new Date().toISOString();
    const context: AccessContext = {
      namespaceId: TRUSTSIEVE_NAMESPACE,
      actor: agent,
      authority: OWNER,
      owner: OWNER,
      purpose: TRUSTSIEVE_PURPOSE,
      traceId,
      enabledToolNamespaces: ["files", "messages"],
      now,
    };

    return this.turns.execute({
      version: "1",
      executionId: crypto.randomUUID(),
      agent,
      context,
      message: {
        version: "1",
        id: crypto.randomUUID(),
        sender: CALLER,
        receiver: agent,
        purpose: TRUSTSIEVE_PURPOSE,
        payload: { job_id: jobId, question },
        traceId,
        createdAt: now,
      },
      tools: this.toolDefinitions,
      options: { maxSteps: 8, maxToolCalls: 8, timeoutMs: 30_000 },
      metadata: { product: "trustsieve", role: agent.agentId },
    });
  }
}
