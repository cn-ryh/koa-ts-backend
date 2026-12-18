import type { ChangePasswordInput, PageQuery } from "../schemas/auth.schema.js";
import type { AuthContext } from "../middlewares/auth.js";
import { store } from "../store/store.js";
import type { UserStatus } from "../store/types.js";
import { AppError } from "../utils/app-error.js";
import { ErrorCode } from "../utils/error-codes.js";
import { hashPassword, verifyPassword } from "../utils/security.js";
import {
  assertSelfAccount,
  getAccountOrThrow,
  toAccountDetail,
  type AccountDetail,
} from "./user-helpers.js";

export interface AccountPageResult {
  total: number;
  page: number;
  pageSize: number;
  items: AccountDetail[];
}

function getAccountDetail(accountId: number): AccountDetail {
  return toAccountDetail(getAccountOrThrow(accountId));
}

function pageAccounts(query: PageQuery): AccountPageResult {
  const keyword = query.keyword.toLowerCase();
  const filtered = store.accounts.filter((account) => {
    if (query.status !== undefined && account.status !== query.status) {
      return false;
    }
    if (!keyword) {
      return true;
    }
    return (
      account.account.toLowerCase().includes(keyword) ||
      account.name.toLowerCase().includes(keyword)
    );
  });

  const start = (query.page - 1) * query.pageSize;
  const items = filtered.slice(start, start + query.pageSize).map(toAccountDetail);

  return {
    total: filtered.length,
    page: query.page,
    pageSize: query.pageSize,
    items,
  };
}

function updateAccountStatus(
  accountId: number,
  status: UserStatus,
  auth: AuthContext,
): AccountDetail {
  const account = getAccountOrThrow(accountId);
  assertSelfAccount(auth, accountId);

  account.status = status;
  account.updatedAt = new Date().toISOString();

  return toAccountDetail(account);
}

function changePassword(
  accountId: number,
  input: ChangePasswordInput,
  auth: AuthContext,
): { updated: true } {
  const account = getAccountOrThrow(accountId);
  assertSelfAccount(auth, accountId);

  if (!verifyPassword(input.oldPassword, account.passwordHash)) {
    throw new AppError(400, ErrorCode.BAD_REQUEST, "原密码不正确");
  }

  account.passwordHash = hashPassword(input.newPassword);
  account.updatedAt = new Date().toISOString();

  return { updated: true };
}

export const accountService = {
  getAccountDetail,
  pageAccounts,
  updateAccountStatus,
  changePassword,
};

export { getAccountDetail, pageAccounts, updateAccountStatus, changePassword };
