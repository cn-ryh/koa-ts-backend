import type { Context, Middleware } from "koa";
import {
  createOrderSchema,
  listOrdersQuerySchema,
  orderIdParamSchema,
} from "../schemas/order.schema.js";
import { orderService } from "../services/order.service.js";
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

export const createOrder: Middleware = (ctx) => {
  const auth = requireBuyer(ctx);
  const input = parse(createOrderSchema, ctx.request.body);
  const order = orderService.createOrder(input, {
    accountId: auth.accountId,
    userId: auth.userId,
  });

  sendSuccess(ctx, order, 201);
};

export const listOrders: Middleware = (ctx) => {
  const auth = requireBuyer(ctx);
  const query = parse(listOrdersQuerySchema, ctx.query);
  const result = orderService.listOrders(auth.accountId, {
    page: query.page ?? 1,
    pageSize: Math.min(query.pageSize ?? 10, 50),
    ...(query.status ? { status: query.status } : {}),
  });

  sendSuccess(ctx, result);
};

export const getOrderById: Middleware = (ctx) => {
  const auth = requireBuyer(ctx);
  const { id } = parse(orderIdParamSchema, ctx.params);
  const order = orderService.getOrderById(id, auth.accountId);

  sendSuccess(ctx, order);
};

export const cancelOrder: Middleware = (ctx) => {
  const auth = requireBuyer(ctx);
  const { id } = parse(orderIdParamSchema, ctx.params);
  const order = orderService.cancelOrder(id, auth.accountId);

  sendSuccess(ctx, order);
};
