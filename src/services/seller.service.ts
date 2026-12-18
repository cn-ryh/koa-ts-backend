import type { AuthContext } from "../middlewares/auth.js";
import type { PageQuery, UpdateSellerInput } from "../schemas/auth.schema.js";
import { store } from "../store/store.js";
import type { UserStatus } from "../store/types.js";
import { AppError } from "../utils/app-error.js";
import { ErrorCode } from "../utils/error-codes.js";
import {
  assertPhoneUnique,
  assertSelfProfile,
  findAccountById,
  toSellerDetail,
  type SellerDetail,
} from "./user-helpers.js";

export interface SellerPageResult {
  total: number;
  page: number;
  pageSize: number;
  items: SellerDetail[];
}

function getSellerOrThrow(sellerId: number) {
  const seller = store.sellers.find((item) => item.id === sellerId);

  if (!seller) {
    throw new AppError(404, ErrorCode.SELLER_NOT_FOUND, "卖家不存在");
  }

  return seller;
}

function getSellerDetail(sellerId: number): SellerDetail {
  return toSellerDetail(getSellerOrThrow(sellerId));
}

function pageSellers(query: PageQuery): SellerPageResult {
  const keyword = query.keyword.toLowerCase();
  const accountsById = new Map(store.accounts.map((account) => [account.id, account]));

  const filtered = store.sellers.filter((seller) => {
    if (query.status !== undefined && seller.status !== query.status) {
      return false;
    }
    if (!keyword) {
      return true;
    }
    const accountName = accountsById.get(seller.accountId)?.account ?? "";
    return (
      seller.name.toLowerCase().includes(keyword) ||
      seller.phone.toLowerCase().includes(keyword) ||
      seller.shopName.toLowerCase().includes(keyword) ||
      accountName.toLowerCase().includes(keyword)
    );
  });

  const start = (query.page - 1) * query.pageSize;
  const items = filtered.slice(start, start + query.pageSize).map(toSellerDetail);

  return {
    total: filtered.length,
    page: query.page,
    pageSize: query.pageSize,
    items,
  };
}

function updateSeller(sellerId: number, input: UpdateSellerInput, auth: AuthContext): SellerDetail {
  const seller = getSellerOrThrow(sellerId);
  assertSelfProfile(auth, seller);

  if (input.phone !== undefined && input.phone !== seller.phone) {
    assertPhoneUnique(input.phone, { accountId: seller.accountId, sellerId: seller.id });
  }

  if (input.name !== undefined) {
    seller.name = input.name;
  }
  if (input.phone !== undefined) {
    seller.phone = input.phone;
  }
  if (input.shopName !== undefined) {
    seller.shopName = input.shopName;
  }

  const now = new Date().toISOString();
  seller.updatedAt = now;

  const account = findAccountById(seller.accountId);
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

  return toSellerDetail(seller);
}

function updateSellerStatus(sellerId: number, status: UserStatus, auth: AuthContext): SellerDetail {
  const seller = getSellerOrThrow(sellerId);
  assertSelfProfile(auth, seller);

  seller.status = status;
  seller.updatedAt = new Date().toISOString();

  return toSellerDetail(seller);
}

export const sellerService = {
  getSellerDetail,
  pageSellers,
  updateSeller,
  updateSellerStatus,
};

export { getSellerDetail, pageSellers, updateSeller, updateSellerStatus };
