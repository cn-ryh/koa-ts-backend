import type { Middleware } from "koa";
import { env } from "../config/env.js";
import { resetStore, store } from "../store/store.js";
import { AppError } from "../utils/app-error.js";
import { ErrorCode } from "../utils/error-codes.js";
import { sendSuccess } from "../utils/response.js";

export const resetData: Middleware = (ctx) => {
  if (env.NODE_ENV === "production" || process.env.NODE_ENV === "production") {
    throw new AppError(403, ErrorCode.FORBIDDEN, "生产环境不允许重置数据");
  }

  resetStore();

  sendSuccess(ctx, {
    products: store.products.length,
    orders: store.orders.length,
    payments: store.payments.length,
  });
};
