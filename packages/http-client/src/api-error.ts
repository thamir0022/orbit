import { AxiosError, isAxiosError, isCancel } from "axios";
import type { ApiFailure } from "./types/api.types";

export type ApiErrorType =
  "CLIENT" | "SERVER" | "NETWORK" | "TIMEOUT" | "CANCELED" | "UNKNOWN";

type ErrorDetails = ApiFailure["error"]["details"];

interface ErrorInfo {
  statusCode?: number;
  code?: string;
  details?: ErrorDetails;
  path?: string;
  timestamp?: string;
}

/** The public error for failed Orbit requests. Its message can be shown in the UI. */
export class ApiError extends Error {
  readonly name = "ApiError";
  readonly statusCode?: number;
  readonly code?: string;
  readonly details?: ErrorDetails;
  readonly path?: string;
  readonly timestamp?: string;

  constructor(
    readonly type: ApiErrorType,
    message: string,
    info: ErrorInfo = {},
    cause?: unknown,
  ) {
    super(message, { cause });
    this.statusCode = info.statusCode;
    this.code = info.code;
    this.details = info.details;
    this.path = info.path;
    this.timestamp = info.timestamp;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isDetails(value: unknown): value is NonNullable<ErrorDetails> {
  return (
    isRecord(value) &&
    Object.values(value).every(
      (entry) => typeof entry === "string" || typeof entry === "number",
    )
  );
}

/** Converts Axios, transport, or unexpected failures into a displayable error. */
export function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;

  if (
    isCancel(error) ||
    (isAxiosError(error) &&
      (error.code === AxiosError.ERR_CANCELED ||
        error.code === AxiosError.ECONNABORTED))
  ) {
    return new ApiError("CANCELED", "The request was canceled.", {}, error);
  }

  if (isAxiosError<unknown>(error)) {
    const { code, response } = error;

    if (response) {
      const { status, data } = response;
      const body = isRecord(data) && data.success === false ? data : {};
      const detail = isRecord(body.error) ? body.error : {};
      const message =
        typeof body.message === "string" && body.message.trim()
          ? body.message
          : `The request failed (HTTP ${status}).`;

      return new ApiError(
        status >= 500 ? "SERVER" : "CLIENT",
        message,
        {
          statusCode: status,
          code: typeof detail.code === "string" ? detail.code : undefined,
          details: isDetails(detail.details) ? detail.details : undefined,
          path: typeof body.path === "string" ? body.path : undefined,
          timestamp:
            typeof body.timestamp === "string" ? body.timestamp : undefined,
        },
        error,
      );
    }

    if (code === AxiosError.ETIMEDOUT) {
      return new ApiError(
        "TIMEOUT",
        "The request timed out. Please try again.",
        { code },
        error,
      );
    }

    if (code === AxiosError.ERR_NETWORK || error.request) {
      return new ApiError(
        "NETWORK",
        "Unable to reach the server. Check your connection and try again.",
        { code },
        error,
      );
    }
  }

  return new ApiError(
    "UNKNOWN",
    "The request could not be completed.",
    {},
    error,
  );
}
