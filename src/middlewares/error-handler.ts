import type { Middleware } from "koa";
import { logger } from "../config/logger.js";
import { AppError } from "../utils/app-error.js";

interface HttpError extends Error {
  status: number;
  expose?: boolean;
}

function isHttpError(error: unknown): error is HttpError {
  return (
    error instanceof Error &&
    "status" in error &&
    typeof (error as { status?: unknown }).status === "number"
  );
}

function statusCodeToErrorCode(status: number): string {
  switch (status) {
    case 400:
      return "BAD_REQUEST";
    case 401:
      return "UNAUTHORIZED";
    case 403:
      return "FORBIDDEN";
    case 404:
      return "NOT_FOUND";
    case 405:
      return "METHOD_NOT_ALLOWED";
    case 409:
      return "CONFLICT";
    case 413:
      return "PAYLOAD_TOO_LARGE";
    case 415:
      return "UNSUPPORTED_MEDIA_TYPE";
    case 422:
      return "UNPROCESSABLE_ENTITY";
    default:
      return status >= 500 ? "INTERNAL_SERVER_ERROR" : "REQUEST_ERROR";
  }
}

function normalizeError(error: unknown): AppError {
  if (error instanceof AppError) {
    return error;
  }

  if (isHttpError(error)) {
    const status = error.status >= 400 && error.status < 600 ? error.status : 500;
    const message =
      error.expose && error.message
        ? error.message
        : status >= 500
          ? "Internal server error"
          : "Request failed";

    return new AppError(status, statusCodeToErrorCode(status), message);
  }

  return new AppError(500, "INTERNAL_SERVER_ERROR", "Internal server error");
}

export function errorHandler(): Middleware {
  return async (ctx, next) => {
    try {
      await next();
    } catch (error) {
      const appError = normalizeError(error);

      if (appError.status >= 500) {
        logger.error({ err: error, requestId: ctx.state.requestId }, "unhandled request error");
      } else {
        logger.warn(
          {
            requestId: ctx.state.requestId,
            status: appError.status,
            code: appError.code,
          },
          appError.message,
        );
      }

      ctx.status = appError.status;
      ctx.body = {
        success: false,
        error: {
          code: appError.code,
          message: appError.message,
          ...(appError.details !== undefined ? { details: appError.details } : {}),
        },
        requestId: ctx.state.requestId,
      };
    }
  };
}
