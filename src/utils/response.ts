import type { Context } from "koa";

export interface ApiSuccessResponse<T> {
  success: true;
  data: T;
  requestId: string;
}

export function sendSuccess<T>(ctx: Context, data: T, status = 200): void {
  const body: ApiSuccessResponse<T> = {
    success: true,
    data,
    requestId: ctx.state.requestId,
  };

  ctx.status = status;
  ctx.body = body;
}
