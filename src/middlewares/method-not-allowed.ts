import type { Middleware } from "koa";
import { ErrorCode } from "../utils/error-codes.js";

export function methodNotAllowed(): Middleware {
  return async (ctx, next) => {
    await next();

    if (ctx.status !== 405) {
      return;
    }

    ctx.body = {
      code: ErrorCode.METHOD_NOT_ALLOWED,
      message: `接口 ${ctx.path} 不支持 ${ctx.method} 方法`,
      data: null,
    };
  };
}
