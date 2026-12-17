import type { Middleware } from "koa";

export function notFound(): Middleware {
  return async (ctx) => {
    if (ctx.status !== 404 || ctx.body != null) {
      return;
    }

    ctx.status = 404;
    ctx.body = {
      success: false,
      error: {
        code: "NOT_FOUND",
        message: `Route ${ctx.method} ${ctx.path} not found`,
      },
      requestId: ctx.state.requestId,
    };
  };
}
