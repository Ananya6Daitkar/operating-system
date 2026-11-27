import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { DEMO_PAGE } from "./demo-page.js";

import { ZodError } from "zod";

import { TrustSieveService, TrustSieveServiceError } from "./service.js";
import { signingKeyCard, verifyReceipt } from "./attestation.js";
import { handleMcpRequest, mcpDiscovery } from "./mcp.js";
import { SERVICE_CARD } from "./service-card.js";
import { handleSharedNetCall } from "./sharednet-adapter.js";

const service = new TrustSieveService();
const port = Number.parseInt(process.env.PORT ?? "8787", 10);
const agenticRoot = path.resolve(fileURLToPath(new URL("../agentic/", import.meta.url)));

const MIME_TYPES: Record<string, string> = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".hocon": "text/plain; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
};

function requestBaseUrl(request: IncomingMessage): string {
  if (process.env.PUBLIC_BASE_URL) return process.env.PUBLIC_BASE_URL;
  const forwarded = request.headers["x-forwarded-proto"];
  const protocol = typeof forwarded === "string" ? forwarded.split(",")[0]?.trim() : "http";
  return `${protocol || "http"}://${request.headers.host ?? `localhost:${port}`}`;
}

function send(response: ServerResponse, status: number, body: unknown): void {
  response.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
  });
  response.end(JSON.stringify(body, null, 2));
}

function sendHtml(response: ServerResponse, status: number, body: string): void {
  response.writeHead(status, {
    "content-type": "text/html; charset=utf-8",
    "cache-control": "no-store",
  });
  response.end(body);
}

async function sendAgenticFile(request: IncomingMessage, response: ServerResponse): Promise<boolean> {
  if (request.method !== "GET" || !request.url || !(request.url === "/agentic" || request.url.startsWith("/agentic/"))) return false;
  const url = new URL(request.url, "http://trustsieve.local");
  let relative = url.pathname === "/agentic" || url.pathname === "/agentic/"
    ? "index.html"
    : decodeURIComponent(url.pathname.slice("/agentic/".length));
  if (!relative || relative.includes("\0") || relative.split("/").includes("..")) {
    response.writeHead(403, { "cache-control": "no-store" });
    response.end("Forbidden");
    return true;
  }
  const target = path.resolve(agenticRoot, relative);
  if (target !== agenticRoot && !target.startsWith(`${agenticRoot}${path.sep}`)) {
    response.writeHead(403, { "cache-control": "no-store" });
    response.end("Forbidden");
    return true;
  }
  try {
    const body = await readFile(target);
    const type = MIME_TYPES[path.extname(target).toLowerCase()] ?? "application/octet-stream";
    response.writeHead(200, {
      "content-type": type,
      "cache-control": "no-store",
      "access-control-allow-origin": "*",
      "cross-origin-resource-policy": "cross-origin",
    });
    response.end(body);
  } catch (error) {
    const code = error && typeof error === "object" && "code" in error ? error.code : undefined;
    response.writeHead(code === "ENOENT" ? 404 : 500, { "cache-control": "no-store" });
    response.end(code === "ENOENT" ? "Not found" : "Unable to read agentic-web asset");
  }
  return true;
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
    if (await sendAgenticFile(request, response)) return;
    if (request.method === "GET" && (request.url === "/demo" || request.url === "/demo/")) {
      return sendHtml(response, 200, DEMO_PAGE);
    }
    if (request.method === "GET" && request.url === "/health") {
      return send(response, 200, { status: "ok", service: "trustsieve.scan" });
    }
    if (request.method === "GET" && (request.url === "/" || request.url === "/mcp")) {
      return send(response, 200, {
        ...mcpDiscovery(requestBaseUrl(request)),
        status: "ready",
        usage: "MCP clients send JSON-RPC requests to this URL with HTTP POST.",
        browser_discovery: `${requestBaseUrl(request).replace(/\/$/u, "")}/.well-known/agent.json`,
      });
    }
    if (request.method === "GET" && request.url === "/service-card") {
      return send(response, 200, SERVICE_CARD);
    }
    if (
      request.method === "GET" &&
      (request.url === "/.well-known/agent.json" || request.url === "/agent-card.json")
    ) {
      return send(response, 200, mcpDiscovery(requestBaseUrl(request)));
    }
    if (request.method === "GET" && request.url === "/v1/signing-key") {
      return send(response, 200, signingKeyCard());
    }
    if (request.method === "POST" && request.url === "/v1/verify-receipt") {
      return send(response, 200, verifyReceipt(await readJson(request)));
    }
    if (request.method === "POST" && request.url === "/mcp") {
      const result = await handleMcpRequest(await readJson(request));
      if (result === undefined) {
        response.writeHead(202, { "cache-control": "no-store" });
        return response.end();
      }
      return send(response, 200, result);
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
