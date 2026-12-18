import { store } from "../store/store.js";
import type { ProductCategory, ProductRecord, ProductStatus, SellerRecord } from "../store/types.js";
import { AppError } from "../utils/app-error.js";
import { ErrorCode } from "../utils/error-codes.js";

export interface ProductListQuery {
  keyword?: string;
  status?: string;
  category?: string;
  page?: number;
  pageSize?: number;
}

export interface ProductListResult {
  total: number;
  page: number;
  pageSize: number;
  items: ProductRecord[];
}

export interface CreateProductInput {
  title: string;
  price: number;
  stock: number;
  category: ProductCategory;
  description?: string;
}

const DEFAULT_PAGE = 1;
const DEFAULT_PAGE_SIZE = 50;
const MAX_PAGE_SIZE = 50;

function normalizePositiveInteger(value: unknown, fallback: number): number {
  if (typeof value === "number" && Number.isInteger(value) && value > 0) {
    return value;
  }

  if (typeof value === "string") {
    const trimmed = value.trim();

    if (/^\d+$/.test(trimmed)) {
      const parsed = Number(trimmed);

      if (Number.isInteger(parsed) && parsed > 0) {
        return parsed;
      }
    }
  }

  return fallback;
}

function assertPositiveQuantity(quantity: number): void {
  if (!Number.isInteger(quantity) || quantity <= 0) {
    throw new AppError(400, ErrorCode.BAD_REQUEST, "购买数量必须为正整数");
  }
}

export const productService = {
  list(query: ProductListQuery = {}): ProductListResult {
    const page = normalizePositiveInteger(query.page, DEFAULT_PAGE);
    const rawPageSize = normalizePositiveInteger(query.pageSize, DEFAULT_PAGE_SIZE);
    const pageSize = Math.min(rawPageSize, MAX_PAGE_SIZE);
    const keyword = query.keyword?.trim().toLowerCase() ?? "";
    const status = query.status?.trim() ?? "";
    const category = query.category?.trim() ?? "";

    const filtered = store.products.filter((product) => {
      if (keyword && !product.title.toLowerCase().includes(keyword)) {
        return false;
      }

      if (status && product.status !== status) {
        return false;
      }

      if (category && product.category !== category) {
        return false;
      }

      return true;
    });

    const start = (page - 1) * pageSize;
    const items = filtered.slice(start, start + pageSize);

    return {
      total: filtered.length,
      page,
      pageSize,
      items,
    };
  },

  getById(id: number): ProductRecord {
    const product = store.products.find((item) => item.id === id);

    if (!product) {
      throw new AppError(404, ErrorCode.PRODUCT_NOT_FOUND, "商品不存在");
    }

    return product;
  },

  create(input: CreateProductInput, seller: SellerRecord): ProductRecord {
    const now = new Date().toISOString();
    const product: ProductRecord = {
      id: store.nextProductId(),
      title: input.title,
      price: input.price,
      stock: input.stock,
      category: input.category,
      status: "on",
      sellerName: seller.shopName || seller.name || "我",
      description: input.description ?? "",
      sellerId: seller.id,
      createdAt: now,
      updatedAt: now,
    };

    store.products.push(product);

    return product;
  },

  updateStatus(id: number, status: ProductStatus): ProductRecord {
    if (status !== "on" && status !== "off") {
      throw new AppError(400, ErrorCode.BAD_REQUEST, "商品状态不合法，仅支持 on 或 off");
    }

    const product = productService.getById(id);
    product.status = status;
    product.updatedAt = new Date().toISOString();

    return product;
  },

  /**
   * Atomically checks and deducts stock. This method is synchronous on purpose:
   * there is no await between validation and mutation, so concurrent requests in
   * Node's single-threaded runtime cannot oversell.
   */
  deductStock(productId: number, quantity: number): ProductRecord {
    assertPositiveQuantity(quantity);

    const product = productService.getById(productId);

    if (product.status !== "on") {
      throw new AppError(409, ErrorCode.PRODUCT_OFF_SHELF, "商品已下架");
    }

    if (product.stock < quantity) {
      throw new AppError(409, ErrorCode.STOCK_NOT_ENOUGH, "库存不足");
    }

    product.stock -= quantity;
    product.updatedAt = new Date().toISOString();

    return product;
  },

  restoreStock(productId: number, quantity: number): void {
    assertPositiveQuantity(quantity);

    const product = store.products.find((item) => item.id === productId);

    if (!product) {
      return;
    }

    product.stock += quantity;
    product.updatedAt = new Date().toISOString();
  },

  getSnapshot(productId: number): ProductRecord {
    return { ...productService.getById(productId) };
  },
};
