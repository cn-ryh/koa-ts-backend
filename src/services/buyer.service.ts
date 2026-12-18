import type { AuthContext } from "../middlewares/auth.js";
import type { PageQuery, UpdateBuyerInput } from "../schemas/auth.schema.js";
import { store } from "../store/store.js";
import type { UserStatus } from "../store/types.js";
import { AppError } from "../utils/app-error.js";
import { ErrorCode } from "../utils/error-codes.js";
import {
  assertPhoneUnique,
  assertSelfProfile,
  findAccountById,
  toBuyerDetail,
  type BuyerDetail,
} from "./user-helpers.js";

export interface BuyerPageResult {
  total: number;
  page: number;
  pageSize: number;
  items: BuyerDetail[];
}

function getBuyerOrThrow(buyerId: number) {
  const buyer = store.buyers.find((item) => item.id === buyerId);

  if (!buyer) {
    throw new AppError(404, ErrorCode.BUYER_NOT_FOUND, "买家不存在");
  }

  return buyer;
}

function getBuyerDetail(buyerId: number): BuyerDetail {
  return toBuyerDetail(getBuyerOrThrow(buyerId));
}

function pageBuyers(query: PageQuery): BuyerPageResult {
  const keyword = query.keyword.toLowerCase();
  const accountsById = new Map(store.accounts.map((account) => [account.id, account]));

  const filtered = store.buyers.filter((buyer) => {
    if (query.status !== undefined && buyer.status !== query.status) {
      return false;
    }
    if (!keyword) {
      return true;
    }
    const accountName = accountsById.get(buyer.accountId)?.account ?? "";
    return (
      buyer.name.toLowerCase().includes(keyword) ||
      buyer.phone.toLowerCase().includes(keyword) ||
      accountName.toLowerCase().includes(keyword)
    );
  });

  const start = (query.page - 1) * query.pageSize;
  const items = filtered.slice(start, start + query.pageSize).map(toBuyerDetail);

  return {
    total: filtered.length,
    page: query.page,
    pageSize: query.pageSize,
    items,
  };
}

function updateBuyer(buyerId: number, input: UpdateBuyerInput, auth: AuthContext): BuyerDetail {
  const buyer = getBuyerOrThrow(buyerId);
  assertSelfProfile(auth, buyer);

  if (input.phone !== undefined && input.phone !== buyer.phone) {
    assertPhoneUnique(input.phone, { accountId: buyer.accountId, buyerId: buyer.id });
  }

  if (input.name !== undefined) {
    buyer.name = input.name;
  }
  if (input.phone !== undefined) {
    buyer.phone = input.phone;
  }
  if (input.cooperationStatus !== undefined) {
    buyer.cooperationStatus = input.cooperationStatus;
  }

  const now = new Date().toISOString();
  buyer.updatedAt = now;

  const account = findAccountById(buyer.accountId);
  if (account) {
    let accountChanged = false;
    if (input.name !== undefined && account.name !== input.name) {
      account.name = input.name;
      accountChanged = true;
    }
    if (input.phone !== undefined && account.phone !== input.phone) {
      account.phone = input.phone;
      accountChanged = true;
    }
    if (accountChanged) {
      account.updatedAt = now;
    }
  }

  return toBuyerDetail(buyer);
}

function updateBuyerStatus(buyerId: number, status: UserStatus, auth: AuthContext): BuyerDetail {
  const buyer = getBuyerOrThrow(buyerId);
  assertSelfProfile(auth, buyer);

  buyer.status = status;
  buyer.updatedAt = new Date().toISOString();

  return toBuyerDetail(buyer);
}

export const buyerService = {
  getBuyerDetail,
  pageBuyers,
  updateBuyer,
  updateBuyerStatus,
};

export { getBuyerDetail, pageBuyers, updateBuyer, updateBuyerStatus };
