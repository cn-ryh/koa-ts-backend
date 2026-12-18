import type { Middleware } from "koa";
import { logger } from "../config/logger.js";
import { AppError } from "../utils/app-error.js";
import { ErrorCode } from "../utils/error-codes.js";
import { z } from "zod";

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

function statusCodeToErrorCode(status: number): number {
  switch (status) {
    case 400:
      return ErrorCode.BAD_REQUEST;
    case 401:
      return ErrorCode.UNAUTHORIZED;
    case 403:
      return ErrorCode.FORBIDDEN;
    case 404:
      return ErrorCode.NOT_FOUND;
    case 405:
      return ErrorCode.METHOD_NOT_ALLOWED;
    default:
      return status >= 500 ? ErrorCode.INTERNAL_ERROR : status * 100;
  }
}

function normalizeError(error: unknown): AppError {
  if (error instanceof AppError) {
    return error;
  }

  if (error instanceof z.ZodError) {
    return new AppError(400, ErrorCode.BAD_REQUEST, "请求参数不合法", {
      ...z.flattenError(error),
    });
  }

  if (error instanceof SyntaxError && isHttpError(error) && error.status === 400) {
    return new AppError(400, ErrorCode.BAD_REQUEST, "请求体必须是合法 JSON");
  }

  if (isHttpError(error)) {
    const status = error.status >= 400 && error.status < 600 ? error.status : 500;
    const message =
      error.expose && error.message ? error.message : status >= 500 ? "服务器内部错误" : "请求失败";

    return new AppError(status, statusCodeToErrorCode(status), message);
  }

  return new AppError(500, ErrorCode.INTERNAL_ERROR, "服务器内部错误");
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
        code: appError.code,
        message: appError.message,
        data: null,
      };
    }
  };
}
