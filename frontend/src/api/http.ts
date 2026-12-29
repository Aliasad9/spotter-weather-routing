import { ResponseShapeError } from "./parse-shared";

interface ApiErrorOptions {
  status: number;
  code: string;
  fields?: Record<string, string[]> | null;
}

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly fields: Record<string, string[]> | null;

  constructor(message: string, options: ApiErrorOptions) {
    super(message);
    this.name = "ApiError";
    this.status = options.status;
    this.code = options.code;
    this.fields = options.fields ?? null;
  }
}

export function isAbortError(error: unknown): boolean {
  return (
    (error instanceof DOMException && error.name === "AbortError") ||
    (error instanceof Error && error.name === "AbortError")
  );
}

export async function fetchJson(path: string, init: RequestInit = {}): Promise<unknown> {
  const headers = new Headers(init.headers);
  headers.set("Accept", "application/json");
  if (init.body !== undefined && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  let response: Response;
  try {
    response = await fetch(path, { ...init, headers });
  } catch (error) {
    if (isAbortError(error)) {
      throw error;
    }
    throw new ApiError(
      "Unable to reach the planning service. Check your connection and try again.",
      { status: 0, code: "network_error" },
    );
  }

  const payload = await readJson(response);
  if (!response.ok) {
    throw buildError(payload, response.status);
  }
  return payload;
}

export function parseApiResponse<T>(
  payload: unknown,
  parser: (value: unknown) => T,
): T {
  try {
    return parser(payload);
  } catch (error) {
    if (error instanceof ResponseShapeError) {
      throw new ApiError(
        "The planning service returned an unexpected response.",
        { status: 502, code: "invalid_response" },
      );
    }
    throw error;
  }
}

export function toUserMessage(error: unknown): string {
  if (error instanceof ApiError) {
    const fieldMessages = error.fields
      ? Object.values(error.fields).flat().filter((message) => message.length > 0)
      : [];
    if (fieldMessages.length > 0 && fieldMessages[0] !== error.message) {
      return `${error.message} ${fieldMessages.join(" ")}`;
    }
    return error.message;
  }
  return "Something went wrong while planning the route. Please try again.";
}

async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch (error) {
    if (isAbortError(error)) {
      throw error;
    }
    return null;
  }
}

function buildError(payload: unknown, status: number): ApiError {
  const fallbackMessage =
    status >= 500
      ? "The planning service is having trouble right now. Please try again."
      : "The request could not be completed.";
  const fallbackCode = status === 0 ? "network_error" : "request_failed";

  if (typeof payload !== "object" || payload === null || !("error" in payload)) {
    return new ApiError(fallbackMessage, { status, code: fallbackCode });
  }

  const error = (payload as { error?: unknown }).error;
  if (typeof error !== "object" || error === null) {
    return new ApiError(fallbackMessage, { status, code: fallbackCode });
  }

  const record = error as Record<string, unknown>;
  const message =
    typeof record.message === "string" && record.message.trim().length > 0
      ? record.message
      : fallbackMessage;
  const code = typeof record.code === "string" ? record.code : fallbackCode;
  const fields = parseFields(record.fields);

  return new ApiError(message, { status, code, fields });
}

function parseFields(value: unknown): Record<string, string[]> | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return null;
  }
  const fields: Record<string, string[]> = {};

  function collect(key: string, item: unknown) {
    if (Array.isArray(item)) {
      const messages = item.flatMap((entry) =>
        Array.isArray(entry) || typeof entry === "object" && entry !== null
          ? []
          : [String(entry)],
      );
      if (messages.length > 0) {
        fields[key] = [...(fields[key] ?? []), ...messages];
      }
      return;
    }
    if (typeof item === "object" && item !== null) {
      for (const child of Object.values(item)) {
        collect(key, child);
      }
    }
  }

  for (const [key, fieldValue] of Object.entries(value)) {
    collect(key, fieldValue);
  }
  return Object.keys(fields).length > 0 ? fields : null;
}
