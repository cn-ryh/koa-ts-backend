import type { Context, Middleware } from "koa";
import { z } from "zod";
import {
  createProductSchema,
  productIdParamSchema,
  productListQuerySchema,
  updateProductStatusSchema,
} from "../schemas/product.schema.js";
import { productService } from "../services/product.service.js";
import { store } from "../store/store.js";
import { PRODUCT_CATEGORIES } from "../store/types.js";
import type {
  ProductCategory,
  ProductRecord,
  ProductStatus,
  SellerRecord,
} from "../store/types.js";
import type { AuthContext } from "../middlewares/auth.js";
import { AppError } from "../utils/app-error.js";
import { ErrorCode } from "../utils/error-codes.js";
import { sendSuccess } from "../utils/response.js";

interface ProductView {
  id: number;
  title: string;
  price: number;
  stock: number;
  category: ProductCategory;
  status: ProductStatus;
  sellerName: string;
  description: string;
}

function parseRequest<T extends z.ZodType>(schema: T, input: unknown): z.infer<T> {
  const result = schema.safeParse(input);

  if (!result.success) {
    const message = result.error.issues[0]?.message ?? "请求参数不合法";

    throw new AppError(400, ErrorCode.BAD_REQUEST, message, {
      ...z.flattenError(result.error),
    });
  }

  return result.data;
}

function toProductView(product: ProductRecord): ProductView {
  return {
    id: product.id,
    title: product.title,
    price: product.price,
    stock: product.stock,
    category: product.category,
    status: product.status,
    sellerName: product.sellerName,
    description: product.description,
  };
}

function getAuth(ctx: Context): AuthContext {
  if (!ctx.state.auth) {
    throw new AppError(401, ErrorCode.UNAUTHORIZED, "请先登录");
  }

  return ctx.state.auth;
}

function requireSeller(auth: AuthContext): SellerRecord {
  if (auth.role !== "SELLER") {
    throw new AppError(403, ErrorCode.FORBIDDEN, "无权限，仅卖家可操作");
  }

  const seller = store.sellers.find((item) => item.accountId === auth.accountId);

  if (!seller) {
    throw new AppError(403, ErrorCode.FORBIDDEN, "卖家档案不存在，请先完善卖家信息");
  }

  if (seller.status !== 1) {
    throw new AppError(403, ErrorCode.SELLER_DISABLED, "卖家账号已被禁用");
  }

  return seller;
}

export const listCategories: Middleware = (ctx) => {
  sendSuccess(ctx, [...PRODUCT_CATEGORIES]);
};

export const listProducts: Middleware = (ctx) => {
  const query = parseRequest(productListQuerySchema, ctx.query);
  const result = productService.list(query);

  sendSuccess(ctx, {
    total: result.total,
    page: result.page,
    pageSize: result.pageSize,
    items: result.items.map(toProductView),
  });
};

export const getProduct: Middleware = (ctx) => {
  const { id } = parseRequest(productIdParamSchema, ctx.params);
  const product = productService.getById(id);

  sendSuccess(ctx, toProductView(product));
};

export const createProduct: Middleware = (ctx) => {
  const auth = getAuth(ctx);
  const seller = requireSeller(auth);
  const body = parseRequest(createProductSchema, ctx.request.body);
  const product = productService.create(body, seller);

  sendSuccess(ctx, toProductView(product), 201);
};

export const updateProductStatus: Middleware = (ctx) => {
  const auth = getAuth(ctx);
  const seller = requireSeller(auth);
  const { id } = parseRequest(productIdParamSchema, ctx.params);
  const body = parseRequest(updateProductStatusSchema, ctx.request.body);
  const existing = productService.getById(id);

  if (existing.sellerId !== null && existing.sellerId !== seller.id) {
    throw new AppError(403, ErrorCode.FORBIDDEN, "无权限操作该商品");
  }

  const product = productService.updateStatus(id, body.status);

  sendSuccess(ctx, { id: product.id, status: product.status });
};
