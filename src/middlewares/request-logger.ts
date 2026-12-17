import type { Middleware } from "koa";
import { logger } from "../config/logger.js";

export function requestLogger(): Middleware {
  return async (ctx, next) => {
    const startedAt = performance.now();

    try {
      await next();
    } finally {
      const durationMs = Number((performance.now() - startedAt).toFixed(2));

      logger.info(
        {
          requestId: ctx.state.requestId,
          method: ctx.method,
          path: ctx.originalUrl,
          status: ctx.status,
          durationMs,
        },
        "request completed",
      );
    }
  };
}
