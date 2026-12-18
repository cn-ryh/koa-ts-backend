import type { Middleware } from "koa";
import { accountService } from "../services/account.service.js";
import { authService } from "../services/auth.service.js";
import { buyerService } from "../services/buyer.service.js";
import { sellerService } from "../services/seller.service.js";
import { requireAuthState } from "../services/user-helpers.js";
import {
  accountIdParamSchema,
  buyerIdParamSchema,
  changePasswordSchema,
  createAccountSchema,
  loginSchema,
  pageQuerySchema,
  registerBuyerSchema,
  registerSellerSchema,
  sellerIdParamSchema,
  updateBuyerSchema,
  updateSellerSchema,
  updateStatusSchema,
} from "../schemas/auth.schema.js";
import { sendSuccess } from "../utils/response.js";
import { parse } from "../utils/validate.js";

export const login: Middleware = (ctx) => {
  const input = parse(loginSchema, ctx.request.body);
  const result = authService.login(input);

  sendSuccess(ctx, result);
};

export const registerBuyer: Middleware = (ctx) => {
  const input = parse(registerBuyerSchema, ctx.request.body);
  const result = authService.registerBuyer(input);

  sendSuccess(ctx, result, 201);
};

export const registerSeller: Middleware = (ctx) => {
  const input = parse(registerSellerSchema, ctx.request.body);
  const result = authService.registerSeller(input);

  sendSuccess(ctx, result, 201);
};

export const createAccount: Middleware = (ctx) => {
  requireAuthState(ctx);
  const input = parse(createAccountSchema, ctx.request.body);
  const result = authService.createAccount(input);

  sendSuccess(ctx, result, 201);
};

export const getAccount: Middleware = (ctx) => {
  requireAuthState(ctx);
  const { accountId } = parse(accountIdParamSchema, ctx.params);
  const result = accountService.getAccountDetail(accountId);

  sendSuccess(ctx, result);
};

export const pageAccounts: Middleware = (ctx) => {
  requireAuthState(ctx);
  const query = parse(pageQuerySchema, ctx.query);
  const result = accountService.pageAccounts(query);

  sendSuccess(ctx, result);
};

export const updateAccountStatus: Middleware = (ctx) => {
  const auth = requireAuthState(ctx);
  const { accountId } = parse(accountIdParamSchema, ctx.params);
  const { status } = parse(updateStatusSchema, ctx.request.body);
  const result = accountService.updateAccountStatus(accountId, status, auth);

  sendSuccess(ctx, result);
};

export const changePassword: Middleware = (ctx) => {
  const auth = requireAuthState(ctx);
  const { accountId } = parse(accountIdParamSchema, ctx.params);
  const input = parse(changePasswordSchema, ctx.request.body);
  const result = accountService.changePassword(accountId, input, auth);

  sendSuccess(ctx, result);
};

export const getBuyer: Middleware = (ctx) => {
  requireAuthState(ctx);
  const { buyerId } = parse(buyerIdParamSchema, ctx.params);
  const result = buyerService.getBuyerDetail(buyerId);

  sendSuccess(ctx, result);
};

export const pageBuyers: Middleware = (ctx) => {
  requireAuthState(ctx);
  const query = parse(pageQuerySchema, ctx.query);
  const result = buyerService.pageBuyers(query);

  sendSuccess(ctx, result);
};

export const updateBuyer: Middleware = (ctx) => {
  const auth = requireAuthState(ctx);
  const { buyerId } = parse(buyerIdParamSchema, ctx.params);
  const input = parse(updateBuyerSchema, ctx.request.body);
  const result = buyerService.updateBuyer(buyerId, input, auth);

  sendSuccess(ctx, result);
};

export const updateBuyerStatus: Middleware = (ctx) => {
  const auth = requireAuthState(ctx);
  const { buyerId } = parse(buyerIdParamSchema, ctx.params);
  const { status } = parse(updateStatusSchema, ctx.request.body);
  const result = buyerService.updateBuyerStatus(buyerId, status, auth);

  sendSuccess(ctx, result);
};

export const getSeller: Middleware = (ctx) => {
  requireAuthState(ctx);
  const { sellerId } = parse(sellerIdParamSchema, ctx.params);
  const result = sellerService.getSellerDetail(sellerId);

  sendSuccess(ctx, result);
};

export const pageSellers: Middleware = (ctx) => {
  requireAuthState(ctx);
  const query = parse(pageQuerySchema, ctx.query);
  const result = sellerService.pageSellers(query);

  sendSuccess(ctx, result);
};

export const updateSeller: Middleware = (ctx) => {
  const auth = requireAuthState(ctx);
  const { sellerId } = parse(sellerIdParamSchema, ctx.params);
  const input = parse(updateSellerSchema, ctx.request.body);
  const result = sellerService.updateSeller(sellerId, input, auth);

  sendSuccess(ctx, result);
};

export const updateSellerStatus: Middleware = (ctx) => {
  const auth = requireAuthState(ctx);
  const { sellerId } = parse(sellerIdParamSchema, ctx.params);
  const { status } = parse(updateStatusSchema, ctx.request.body);
  const result = sellerService.updateSellerStatus(sellerId, status, auth);

  sendSuccess(ctx, result);
};
