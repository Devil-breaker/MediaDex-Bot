interface SafeErrorFields {
  operation: string;
  errorType: string;
  statusCode?: number;
  networkCode?: string;
}

const SAFE_NETWORK_CODES = new Set([
  "ECONNRESET",
  "ECONNREFUSED",
  "EAI_AGAIN",
  "ETIMEDOUT",
  "UND_ERR_CONNECT_TIMEOUT",
  "UND_ERR_SOCKET",
]);

function getSafeStatusCode(error: unknown): number | undefined {
  if (!error || typeof error !== "object") return undefined;

  const record = error as Record<string, unknown>;
  for (const key of ["status", "statusCode", "error_code"]) {
    const value = record[key];
    if (typeof value === "number" && Number.isInteger(value) && value >= 100 && value <= 599) {
      return value;
    }
  }

  // Provider clients encode only the HTTP status in their locally-created errors.
  // Never log the message itself because third-party errors may contain URLs or secrets.
  if (error instanceof Error) {
    const match = /\((\d{3})\)/.exec(error.message);
    if (match) return Number(match[1]);
  }
  return undefined;
}

function getSafeNetworkCode(error: unknown): string | undefined {
  if (!(error instanceof Error) || !error.cause || typeof error.cause !== "object") return undefined;
  const causeCode = (error.cause as { code?: unknown }).code;
  return typeof causeCode === "string" && SAFE_NETWORK_CODES.has(causeCode) ? causeCode : undefined;
}

export function logSafeFailure(operation: string, error: unknown): void {
  const fields: SafeErrorFields = {
    operation,
    errorType: error instanceof Error ? error.name : "UnknownError",
  };
  const statusCode = getSafeStatusCode(error);
  if (statusCode !== undefined) fields.statusCode = statusCode;
  const networkCode = getSafeNetworkCode(error);
  if (networkCode !== undefined) fields.networkCode = networkCode;
  console.error("Operation failed", fields);
}
