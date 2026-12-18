import type { Context } from "koa";

export interface ApiSuccessResponse<T> {
  code: 0;
  message: "ok";
  data: T;
}

export function sendSuccess<T>(ctx: Context, data: T, status = 200): void {
  const body: ApiSuccessResponse<T> = {
    code: 0,
    message: "ok",
    data,
  };

  ctx.status = status;
  ctx.body = body;
}
