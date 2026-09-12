import type { AuditEvent, AuditSink } from "@aicoo/sharedos";

/**
 * Optional adapter for the Cloud audit ingest URL supplied during onboarding.
 * SharedOS itself defines the event, while the deployment supplies the URL and
 * bearer credential. It sends one canonical event per request and fails loudly
 * so an unavailable audit trail cannot be mistaken for a complete one.
 */
export class WebhookAuditSink implements AuditSink {
  constructor(
    readonly url: string,
    readonly token?: string,
  ) {}

  async record(event: AuditEvent): Promise<void> {
    const response = await fetch(this.url, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        ...(this.token === undefined ? {} : { authorization: `Bearer ${this.token}` }),
      },
      body: JSON.stringify(event),
      signal: AbortSignal.timeout(5_000),
    });
    if (!response.ok) {
      throw new Error(`Audit forwarding failed with HTTP ${response.status}.`);
    }
  }
}

