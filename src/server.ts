import { createServer, type IncomingMessage, type ServerResponse } from "node:http";

import { ZodError } from "zod";

import { TrustSieveService, TrustSieveServiceError } from "./service.js";
import { SERVICE_CARD } from "./service-card.js";
import { handleSharedNetCall } from "./sharednet-adapter.js";

const service = new TrustSieveService();
const port = Number.parseInt(process.env.PORT ?? "8787", 10);

function send(response: ServerResponse, status: number, body: unknown): void {
  response.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
  });
  response.end(JSON.stringify(body, null, 2));
}

async function readJson(request: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of request) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    size += buffer.length;
    if (size > 64 * 1024) throw new TrustSieveServiceError("Request is too large.", "request_too_large");
    chunks.push(buffer);
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

const server = createServer(async (request, response) => {
  try {
    if (request.method === "GET" && request.url === "/health") {
      return send(response, 200, { status: "ok", service: "trustsieve.scan" });
    }
    if (request.method === "GET" && request.url === "/service-card") {
      return send(response, 200, SERVICE_CARD);
    }
    if (request.method === "POST" && request.url === "/v1/scan") {
      return send(response, 200, await service.scan((await readJson(request)) as never));
    }
    if (request.method === "POST" && request.url === "/v1/sharednet/call") {
      return send(response, 200, await handleSharedNetCall(await readJson(request)));
    }
    return send(response, 404, { error: { code: "not_found", message: "Route not found." } });
  } catch (error) {
    if (error instanceof ZodError) {
      return send(response, 400, {
        error: { code: "invalid_request", message: "Request validation failed.", issues: error.issues },
      });
    }
    if (error instanceof TrustSieveServiceError) {
      return send(response, 500, { error: { code: error.code, message: error.message } });
    }
    const message = error instanceof Error ? error.message : "Unknown server error.";
    return send(response, 500, { error: { code: "internal_error", message } });
  }
});

server.listen(port, () => {
  process.stdout.write(`TrustSieve listening on http://localhost:${port}\n`);
});
