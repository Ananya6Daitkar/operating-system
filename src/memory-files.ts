import type { JsonValue, ResourceOperation, ResourceProvider, ResourceResult } from "@aicoo/sharedos";

function key(path: readonly string[]): string {
  return path.join("/");
}

function errorResult(
  operation: ResourceOperation,
  code: string,
  message: string,
): ResourceResult {
  return {
    operationId: operation.operationId,
    completedAt: new Date().toISOString(),
    status: "failed",
    error: { code, message },
  };
}

export class MemoryFileProvider implements ResourceProvider {
  readonly namespace = "files";
  readonly #values = new Map<string, JsonValue>();

  put(path: readonly string[], content: JsonValue): void {
    this.#values.set(key(path), structuredClone(content));
  }

  get(path: readonly string[]): JsonValue | undefined {
    const value = this.#values.get(key(path));
    return value === undefined ? undefined : structuredClone(value);
  }

  async invoke(operation: ResourceOperation, signal: AbortSignal): Promise<ResourceResult> {
    signal.throwIfAborted();
    const pathKey = key(operation.resource.path);
    const completedAt = new Date().toISOString();

    if (operation.action === "read") {
      const content = this.#values.get(pathKey);
      if (content === undefined) return errorResult(operation, "not_found", "File not found.");
      return {
        operationId: operation.operationId,
        completedAt,
        status: "succeeded",
        output: { content: structuredClone(content) },
      };
    }

    if (operation.action === "create" || operation.action === "replace") {
      const input = operation.input;
      if (typeof input !== "object" || input === null || Array.isArray(input) || !("content" in input)) {
        return errorResult(operation, "invalid_input", "A content field is required.");
      }
      if (operation.action === "create" && this.#values.has(pathKey)) {
        return errorResult(operation, "already_exists", "File already exists.");
      }
      this.#values.set(pathKey, structuredClone(input.content as JsonValue));
      return {
        operationId: operation.operationId,
        completedAt,
        status: "succeeded",
        output: { path: operation.resource.path, stored: true },
      };
    }

    return errorResult(operation, "unsupported_action", `Unsupported action: ${operation.action}`);
  }
}

