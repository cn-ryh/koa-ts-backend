import type { Middleware } from "koa";

export function methodNotAllowed(): Middleware {
  return async (ctx, next) => {
    await next();

    if (ctx.status !== 405) {
      return;
    }

    ctx.body = {
      success: false,
      error: {
        code: "METHOD_NOT_ALLOWED",
        message: `Method ${ctx.method} is not allowed for ${ctx.path}`,
      },
      requestId: ctx.state.requestId,
    };
  };
}
