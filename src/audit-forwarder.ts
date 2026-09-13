import type { AuditEvent, AuditSink } from "@aicoo/sharedos";

/**
 * Optional adapter for the Cloud audit ingest URL supplied during onboarding.
 * SharedOS itself defines the event, while the deployment supplies the URL and
 * bearer credential. Cloud accepts a batch envelope, so a single canonical
 * event is sent as a one-item `events` array. Delivery fails loudly so an
 * unavailable audit trail cannot be mistaken for a complete one.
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
      body: JSON.stringify({ events: [event] }),
      signal: AbortSignal.timeout(5_000),
    });
    if (!response.ok) {
      throw new Error(`Audit forwarding failed with HTTP ${response.status}.`);
    }
  }
}
