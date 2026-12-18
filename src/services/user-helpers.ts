import type { Context, Middleware } from "koa";
import type { AuthContext } from "../middlewares/auth.js";
import { store } from "../store/store.js";
import type { AccountRecord, BuyerRecord, Role, SellerRecord, UserStatus } from "../store/types.js";
import { AppError } from "../utils/app-error.js";
import { ErrorCode } from "../utils/error-codes.js";
import { maskPhone } from "../utils/security.js";

export interface AccountDetail {
  accountId: number;
  account: string;
  name: string;
  phone: string;
  role: Role;
  status: UserStatus;
  createdAt: string;
  updatedAt: string;
}

export interface BuyerDetail {
  id: number;
  accountId: number;
  account: string;
  name: string;
  phone: string;
  status: UserStatus;
  cooperationStatus: 1 | 2;
  createdAt: string;
  updatedAt: string;
}

export interface SellerDetail {
  id: number;
  accountId: number;
  account: string;
  name: string;
  phone: string;
  shopName: string;
  status: UserStatus;
  createdAt: string;
  updatedAt: string;
}

export function toAccountDetail(account: AccountRecord): AccountDetail {
  return {
    accountId: account.id,
    account: account.account,
    name: account.name,
    phone: maskPhone(account.phone),
    role: account.role,
    status: account.status,
    createdAt: account.createdAt,
    updatedAt: account.updatedAt,
  };
}

export function toBuyerDetail(buyer: BuyerRecord): BuyerDetail {
  const account = store.accounts.find((item) => item.id === buyer.accountId);

  return {
    id: buyer.id,
    accountId: buyer.accountId,
    account: account?.account ?? "",
    name: buyer.name,
    phone: maskPhone(buyer.phone),
    status: buyer.status,
    cooperationStatus: buyer.cooperationStatus,
    createdAt: buyer.createdAt,
    updatedAt: buyer.updatedAt,
  };
}

export function toSellerDetail(seller: SellerRecord): SellerDetail {
  const account = store.accounts.find((item) => item.id === seller.accountId);

  return {
    id: seller.id,
    accountId: seller.accountId,
    account: account?.account ?? "",
    name: seller.name,
    phone: maskPhone(seller.phone),
    shopName: seller.shopName,
    status: seller.status,
    createdAt: seller.createdAt,
    updatedAt: seller.updatedAt,
  };
}

export function assertAccountUnique(account: string, excludeAccountId?: number): void {
  const exists = store.accounts.some(
    (item) => item.id !== excludeAccountId && item.account === account,
  );

  if (exists) {
    throw new AppError(409, ErrorCode.ACCOUNT_CONFLICT, "账号已存在");
  }
}

export function assertPhoneUnique(
  phone: string,
  exclude?: { accountId?: number; buyerId?: number; sellerId?: number },
): void {
  const existsInAccounts = store.accounts.some(
    (item) => item.id !== exclude?.accountId && item.phone === phone,
  );
  const existsInBuyers = store.buyers.some(
    (item) => item.id !== exclude?.buyerId && item.phone === phone,
  );
  const existsInSellers = store.sellers.some(
    (item) => item.id !== exclude?.sellerId && item.phone === phone,
  );

  if (existsInAccounts || existsInBuyers || existsInSellers) {
    throw new AppError(409, ErrorCode.PHONE_CONFLICT, "手机号已被使用");
  }
}

export function findAccountById(accountId: number): AccountRecord | undefined {
  return store.accounts.find((item) => item.id === accountId);
}

export function getAccountOrThrow(accountId: number): AccountRecord {
  const account = findAccountById(accountId);

  if (!account) {
    throw new AppError(404, ErrorCode.ACCOUNT_NOT_FOUND, "账号不存在");
  }

  return account;
}

export function assertSelfAccount(auth: AuthContext, targetAccountId: number): void {
  if (auth.accountId !== targetAccountId) {
    throw new AppError(403, ErrorCode.FORBIDDEN, "仅允许操作本人账号");
  }
}

export function assertSelfProfile(
  auth: AuthContext,
  target: { accountId: number },
  message = "仅允许操作本人资料",
): void {
  if (auth.accountId !== target.accountId) {
    throw new AppError(403, ErrorCode.FORBIDDEN, message);
  }
}

export function requireAuthState(ctx: Context): AuthContext {
  const auth = ctx.state.auth;

  if (!auth) {
    throw new AppError(401, ErrorCode.UNAUTHORIZED, "未登录或登录已过期");
  }

  return auth;
}

export type KoaMiddleware = Middleware;
