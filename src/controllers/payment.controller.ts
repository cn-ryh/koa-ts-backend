import type { Context, Middleware } from "koa";
import { createPaymentSchema, paymentIdParamSchema } from "../schemas/payment.schema.js";
import { paymentService } from "../services/payment.service.js";
import { AppError } from "../utils/app-error.js";
import { ErrorCode } from "../utils/error-codes.js";
import { sendSuccess } from "../utils/response.js";
import { parse } from "../utils/validate.js";

function requireBuyer(ctx: Context) {
  const auth = ctx.state.auth;

  if (!auth) {
    throw new AppError(401, ErrorCode.UNAUTHORIZED, "请先登录");
  }

  if (auth.role !== "BUYER") {
    throw new AppError(403, ErrorCode.FORBIDDEN, "仅买家可操作");
  }

  return auth;
}

export const createPayment: Middleware = (ctx) => {
  const auth = requireBuyer(ctx);
  const input = parse(createPaymentSchema, ctx.request.body);

  if (input.method !== "alipay" && input.method !== "wechat") {
    throw new AppError(400, ErrorCode.INVALID_PAYMENT_METHOD, "支付方式只能是 alipay 或 wechat");
  }

  const payment = paymentService.createPayment(
    {
      orderId: input.orderId,
      method: input.method,
    },
    auth.accountId,
  );

  sendSuccess(ctx, payment);
};

export const getPayment: Middleware = (ctx) => {
  const auth = requireBuyer(ctx);
  const { paymentId } = parse(paymentIdParamSchema, ctx.params);
  const payment = paymentService.getPayment(paymentId, auth.accountId);

  sendSuccess(ctx, payment);
};

export const mockPaymentSuccess: Middleware = (ctx) => {
  const auth = requireBuyer(ctx);
  const { paymentId } = parse(paymentIdParamSchema, ctx.params);
  const payment = paymentService.mockSuccess(paymentId, auth.accountId);

  sendSuccess(ctx, payment);
};
