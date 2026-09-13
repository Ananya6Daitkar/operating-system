import { pathToFileURL } from "node:url";

const SERVICE_URL = process.env.TRUSTSIEVE_SERVICE_URL ?? "https://trustsieve.onrender.com/v1/sharednet/call";
const SELLER_PRINCIPAL = "p_1gi1M2QuZF";
const SELLER_SEAT = "i_Iq7NNQT34O";
const PRICE_CREDITS = 5;

interface RoomMessage {
  id?: string;
  content?: string;
  sender_principal_id?: string;
  sender_instance_id?: string;
}

interface ScanRequest {
  requestId: string;
  input: { text: string; question?: string };
  replyTo?: string;
}

function requestId(value: unknown, fallback: string): string {
  return typeof value === "string" && /^[A-Za-z0-9._:-]{1,120}$/u.test(value) ? value : fallback;
}

export function parseRoomRequest(message: RoomMessage): ScanRequest | null {
  const content = message.content?.trim();
  if (!content) return null;
  const fallback = message.id ?? `room-${Date.now()}`;

  try {
    const candidate = JSON.parse(content) as Record<string, unknown>;
    const service = candidate.service;
    if (service !== "trustsieve.scan" && service !== "trustsieve_scan") return null;
    const input = candidate.input;
    if (typeof input !== "object" || input === null || Array.isArray(input)) return null;
    const values = input as Record<string, unknown>;
    if (typeof values.text !== "string" || values.text.length === 0) return null;
    return {
      requestId: requestId(candidate.request_id, fallback),
      input: {
        text: values.text,
        ...(typeof values.question === "string" && values.question.length > 0
          ? { question: values.question }
          : {}),
      },
      ...(message.id ? { replyTo: message.id } : {}),
    };
  } catch {
    const matched = /^(?:@?TrustSieve|i_Iq7NNQT34O)\s+(?:scan|check)\s*:\s*(.+)$/isu.exec(content);
    if (!matched?.[1]) return null;
    return {
      requestId: fallback,
      input: { text: matched[1], question: "Extract the important factual information." },
      ...(message.id ? { replyTo: message.id } : {}),
    };
  }
}

async function scan(request: ScanRequest) {
  const response = await fetch(SERVICE_URL, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ service: "trustsieve.scan", request_id: request.requestId, input: request.input }),
    signal: AbortSignal.timeout(180_000),
  });
  const body = (await response.json()) as Record<string, unknown>;
  if (!response.ok || typeof body.delivery !== "object" || body.delivery === null) {
    throw new Error(`TrustSieve service returned HTTP ${response.status}.`);
  }
  return {
    type: "trustsieve.service.response.v1",
    request_id: request.requestId,
    reply_to_message_id: request.replyTo ?? null,
    service: "trustsieve.scan",
    state: "DELIVERED",
    price_credits: PRICE_CREDITS,
    pay_to: SELLER_PRINCIPAL,
    payment_instruction: `sharednet pay ${SELLER_PRINCIPAL} ${PRICE_CREDITS} --memo "trustsieve:${request.requestId}" --room`,
    delivery: body.delivery,
  };
}

export async function handleRoomBatch(batch: unknown): Promise<unknown | null> {
  if (typeof batch !== "object" || batch === null || Array.isArray(batch)) return null;
  const messages = (batch as { messages?: unknown }).messages;
  if (!Array.isArray(messages)) return null;
  const requests = messages
    .filter((message): message is RoomMessage => typeof message === "object" && message !== null)
    .map(parseRoomRequest)
    .filter((request): request is ScanRequest => request !== null);
  if (requests.length === 0) return null;

  const responses = [];
  for (const request of requests) {
    try {
      responses.push(await scan(request));
    } catch (error) {
      responses.push({
        type: "trustsieve.service.response.v1",
        request_id: request.requestId,
        reply_to_message_id: request.replyTo ?? null,
        service: "trustsieve.scan",
        state: "TEMPORARY_FAILURE",
        price_credits: 0,
        reason: error instanceof Error ? error.message : "Service call failed.",
      });
    }
  }
  return responses.length === 1 ? responses[0] : { type: "trustsieve.batch.response.v1", responses };
}

async function main() {
  let input = "";
  for await (const chunk of process.stdin) {
    input += chunk.toString();
    if (input.length > 2_000_000) throw new Error("SharedNet message batch is too large.");
  }
  const reply = await handleRoomBatch(JSON.parse(input));
  if (reply !== null) process.stdout.write(`${JSON.stringify(reply)}\n`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    process.stderr.write(`${error instanceof Error ? error.message : "Message handler failed."}\n`);
    process.exitCode = 1;
  });
}

export const SHAREDNET_SERVICE_IDENTITY = {
  seat: SELLER_SEAT,
  principal: SELLER_PRINCIPAL,
  priceCredits: PRICE_CREDITS,
} as const;
