import type { Middleware } from "koa";
import { ErrorCode } from "../utils/error-codes.js";

export function notFound(): Middleware {
  return async (ctx) => {
    if (ctx.status !== 404 || ctx.body != null) {
      return;
    }

    ctx.status = 404;
    ctx.body = {
      code: ErrorCode.NOT_FOUND,
      message: `接口 ${ctx.method} ${ctx.path} 不存在`,
      data: null,
    };
  };
}
