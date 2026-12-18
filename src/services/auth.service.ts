import { store } from "../store/store.js";
import type { Role, UserStatus } from "../store/types.js";
import { AppError } from "../utils/app-error.js";
import { ErrorCode } from "../utils/error-codes.js";
import { hashPassword, issueToken, maskPhone, verifyPassword } from "../utils/security.js";
import type {
  CreateAccountInput,
  LoginInput,
  RegisterBuyerInput,
  RegisterSellerInput,
} from "../schemas/auth.schema.js";
import {
  assertAccountUnique,
  assertPhoneUnique,
  findAccountById,
  toAccountDetail,
  type AccountDetail,
} from "./user-helpers.js";

export interface LoginResult {
  token: string;
  accountId: number;
  userId: number;
  role: Role;
  name: string;
}

export interface BuyerRegisterResult {
  accountId: number;
  buyerId: number;
  account: string;
  name: string;
  phone: string;
  role: "BUYER";
  status: UserStatus;
}

export interface SellerRegisterResult {
  accountId: number;
  sellerId: number;
  account: string;
  name: string;
  phone: string;
  shopName: string;
  role: "SELLER";
  status: UserStatus;
}

function login(input: LoginInput): LoginResult {
  const account = store.accounts.find((item) => item.account === input.account);

  if (!account || !verifyPassword(input.password, account.passwordHash)) {
    throw new AppError(401, ErrorCode.UNAUTHORIZED, "账号或密码错误");
  }

  if (account.status !== 1) {
    throw new AppError(403, ErrorCode.ACCOUNT_DISABLED, "账号已被禁用");
  }

  const profile =
    account.role === "BUYER"
      ? store.buyers.find((item) => item.accountId === account.id)
      : store.sellers.find((item) => item.accountId === account.id);

  if (!profile) {
    throw new AppError(401, ErrorCode.UNAUTHORIZED, "账号档案不存在");
  }

  if (profile.status !== 1) {
    if (account.role === "BUYER") {
      throw new AppError(403, ErrorCode.BUYER_DISABLED, "买家账号已被禁用");
    }
    throw new AppError(403, ErrorCode.SELLER_DISABLED, "卖家账号已被禁用");
  }

  const token = issueToken({
    accountId: account.id,
    userId: profile.id,
    role: account.role,
    name: account.name,
  });

  return {
    token,
    accountId: account.id,
    userId: profile.id,
    role: account.role,
    name: account.name,
  };
}

function registerBuyer(input: RegisterBuyerInput): BuyerRegisterResult {
  assertAccountUnique(input.account);
  assertPhoneUnique(input.phone);

  const passwordHash = hashPassword(input.password);
  const now = new Date().toISOString();
  const accountId = store.nextAccountId();
  const buyerId = store.nextBuyerId();

  store.accounts.push({
    id: accountId,
    account: input.account,
    passwordHash,
    name: input.name,
    phone: input.phone,
    role: "BUYER",
    status: 1,
    createdAt: now,
    updatedAt: now,
  });

  store.buyers.push({
    id: buyerId,
    accountId,
    name: input.name,
    phone: input.phone,
    status: 1,
    cooperationStatus: 1,
    createdAt: now,
    updatedAt: now,
  });

  return {
    accountId,
    buyerId,
    account: input.account,
    name: input.name,
    phone: maskPhone(input.phone),
    role: "BUYER",
    status: 1,
  };
}

function registerSeller(input: RegisterSellerInput): SellerRegisterResult {
  if (!input.shopName) {
    throw new AppError(400, ErrorCode.BAD_REQUEST, "卖家必须填写店铺名称");
  }

  assertAccountUnique(input.account);
  assertPhoneUnique(input.phone);

  const passwordHash = hashPassword(input.password);
  const now = new Date().toISOString();
  const accountId = store.nextAccountId();
  const sellerId = store.nextSellerId();

  store.accounts.push({
    id: accountId,
    account: input.account,
    passwordHash,
    name: input.name,
    phone: input.phone,
    role: "SELLER",
    status: 1,
    createdAt: now,
    updatedAt: now,
  });

  store.sellers.push({
    id: sellerId,
    accountId,
    name: input.name,
    phone: input.phone,
    shopName: input.shopName,
    status: 1,
    createdAt: now,
    updatedAt: now,
  });

  return {
    accountId,
    sellerId,
    account: input.account,
    name: input.name,
    phone: maskPhone(input.phone),
    shopName: input.shopName,
    role: "SELLER",
    status: 1,
  };
}

function createAccount(input: CreateAccountInput): AccountDetail {
  const shopName = input.shopName?.trim();

  if (input.role === "SELLER" && !shopName) {
    throw new AppError(400, ErrorCode.BAD_REQUEST, "卖家账号必须填写店铺名称");
  }

  assertAccountUnique(input.account);
  assertPhoneUnique(input.phone);

  const passwordHash = hashPassword(input.password);
  const now = new Date().toISOString();
  const accountId = store.nextAccountId();
  const account = {
    id: accountId,
    account: input.account,
    passwordHash,
    name: input.name,
    phone: input.phone,
    role: input.role,
    status: 1 as const,
    createdAt: now,
    updatedAt: now,
  };

  if (input.role === "BUYER") {
    const buyerId = store.nextBuyerId();
    store.accounts.push(account);
    store.buyers.push({
      id: buyerId,
      accountId,
      name: input.name,
      phone: input.phone,
      status: 1,
      cooperationStatus: 1,
      createdAt: now,
      updatedAt: now,
    });
  } else {
    const sellerId = store.nextSellerId();
    store.accounts.push(account);
    store.sellers.push({
      id: sellerId,
      accountId,
      name: input.name,
      phone: input.phone,
      shopName: shopName ?? "",
      status: 1,
      createdAt: now,
      updatedAt: now,
    });
  }

  return toAccountDetail(account);
}

function findAccount(accountId: number): AccountDetail {
  const account = findAccountById(accountId);

  if (!account) {
    throw new AppError(404, ErrorCode.ACCOUNT_NOT_FOUND, "账号不存在");
  }

  return toAccountDetail(account);
}

export const authService = {
  login,
  registerBuyer,
  registerSeller,
  createAccount,
  findAccount,
};
