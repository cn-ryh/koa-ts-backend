import { z } from "zod";
import { PRODUCT_CATEGORIES } from "../store/types.js";

function optionalNumericQueryParam() {
  return z.preprocess((value) => {
    if (typeof value === "number") {
      return value;
    }

    if (typeof value === "string") {
      const trimmed = value.trim();

      if (/^\d+$/.test(trimmed)) {
        return Number(trimmed);
      }
    }

    return undefined;
  }, z.number().optional());
}

export const productListQuerySchema = z.object({
  keyword: z.string().trim().optional(),
  status: z.enum(["", "on", "off"]).optional(),
  category: z.union([z.literal(""), z.enum(PRODUCT_CATEGORIES)]).optional(),
  page: optionalNumericQueryParam(),
  pageSize: optionalNumericQueryParam(),
});

export type ProductListQuery = z.infer<typeof productListQuerySchema>;

const priceSchema = z.preprocess(
  (value) => {
    if (typeof value === "string") {
      const trimmed = value.trim();

      if (trimmed === "") {
        return value;
      }

      return Number(trimmed);
    }

    return value;
  },
  z
    .number({ error: "价格必须为大于 0 的整数（单位：分）" })
    .int("价格必须为整数（单位：分）")
    .positive("价格必须大于 0"),
);

const stockSchema = z.preprocess(
  (value) => {
    if (typeof value === "string") {
      const trimmed = value.trim();

      if (trimmed === "") {
        return value;
      }

      return Number(trimmed);
    }

    return value;
  },
  z
    .number({ error: "库存必须为 0~999 的整数" })
    .int("库存必须为整数")
    .min(0, "库存不能小于 0")
    .max(999, "库存不能超过 999"),
);

export const createProductSchema = z.object({
  title: z
    .string({ error: "请输入商品标题" })
    .trim()
    .min(1, "请输入商品标题")
    .max(50, "标题不能超过 50 个字符"),
  price: priceSchema,
  stock: stockSchema,
  category: z.enum(PRODUCT_CATEGORIES, { error: "请选择合法分类" }),
  description: z
    .string({ error: "商品描述格式不正确" })
    .trim()
    .max(200, "描述不能超过 200 个字符")
    .optional()
    .default(""),
});

export type CreateProductBody = z.infer<typeof createProductSchema>;

export const updateProductStatusSchema = z.object({
  status: z.enum(["on", "off"], { error: "商品状态不合法，仅支持 on 或 off" }),
});

export type UpdateProductStatusBody = z.infer<typeof updateProductStatusSchema>;

export const productIdParamSchema = z.object({
  id: z
    .string({ error: "商品 ID 不合法" })
    .regex(/^\d+$/, "商品 ID 不合法")
    .transform((value) => Number(value))
    .refine((value) => Number.isSafeInteger(value) && value > 0, "商品 ID 不合法"),
});

export type ProductIdParam = z.infer<typeof productIdParamSchema>;
