import type { Context, Middleware } from "koa";
import { store } from "../store/store.js";
import type { AccountRecord, BuyerRecord, Role, SellerRecord } from "../store/types.js";
import { AppError } from "../utils/app-error.js";
import { ErrorCode } from "../utils/error-codes.js";
import { verifyToken } from "../utils/security.js";

export interface AuthContext {
  accountId: number;
  userId: number;
  role: Role;
  name: string;
  account: AccountRecord;
}

function extractBearerToken(ctx: Context): string | null {
  const header = ctx.get("authorization").trim();

  if (!header) {
    return null;
  }

  const match = /^Bearer\s+(.+)$/i.exec(header);
  const token = match?.[1]?.trim();

  return token && token.length > 0 ? token : null;
}

function findProfile(role: Role, accountId: number): BuyerRecord | SellerRecord | undefined {
  if (role === "BUYER") {
    return store.buyers.find((item) => item.accountId === accountId);
  }
  return store.sellers.find((item) => item.accountId === accountId);
}

export function requireAuth(): Middleware {
  return async (ctx, next) => {
    const token = extractBearerToken(ctx);

    if (!token) {
      throw new AppError(401, ErrorCode.UNAUTHORIZED, "未登录或登录已过期");
    }

    const claims = verifyToken(token);

    if (!claims) {
      throw new AppError(401, ErrorCode.UNAUTHORIZED, "登录凭证无效或已过期");
    }

    const account = store.accounts.find((item) => item.id === claims.accountId);

    if (!account || account.role !== claims.role) {
      throw new AppError(401, ErrorCode.UNAUTHORIZED, "账号不存在");
    }

    if (account.status !== 1) {
      throw new AppError(403, ErrorCode.ACCOUNT_DISABLED, "账号已被禁用");
    }

    const profile = findProfile(account.role, account.id);

    if (!profile) {
      throw new AppError(401, ErrorCode.UNAUTHORIZED, "账号档案不存在");
    }

    if (profile.status !== 1) {
      if (account.role === "BUYER") {
        throw new AppError(403, ErrorCode.BUYER_DISABLED, "买家账号已被禁用");
      }
      throw new AppError(403, ErrorCode.SELLER_DISABLED, "卖家账号已被禁用");
    }

    const auth: AuthContext = {
      accountId: account.id,
      userId: profile.id,
      role: account.role,
      name: account.name,
      account,
    };

    ctx.state.auth = auth;

    await next();
  };
}
