import { randomUUID } from "node:crypto";
import type { Middleware } from "koa";

const MAX_REQUEST_ID_LENGTH = 128;

export function requestId(): Middleware {
  return async (ctx, next) => {
    const incoming = ctx.get("x-request-id").trim();
    const id =
      incoming.length > 0 && incoming.length <= MAX_REQUEST_ID_LENGTH ? incoming : randomUUID();

    ctx.state.requestId = id;
    ctx.set("x-request-id", id);

    await next();
  };
}
