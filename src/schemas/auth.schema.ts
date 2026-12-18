import { z } from "zod";

const accountSchema = z.string().trim().min(3, "账号长度需为 3~64 位").max(64);
const passwordSchema = z.string().min(6, "密码长度需为 6~64 位").max(64);
const nameSchema = z.string().trim().min(1).max(64);
const phoneSchema = z
  .string()
  .trim()
  .regex(/^\d{6,20}$/, "手机号格式不合法");
const shopNameSchema = z.string().trim().min(1).max(128);

export const loginSchema = z.object({
  account: z.string().trim().min(1).max(64),
  password: z.string().min(1).max(64),
});

export const registerBuyerSchema = z.object({
  account: accountSchema,
  password: passwordSchema,
  name: nameSchema,
  phone: phoneSchema,
});

export const registerSellerSchema = registerBuyerSchema.extend({
  shopName: shopNameSchema,
});

export const createAccountSchema = z
  .object({
    account: accountSchema,
    password: passwordSchema,
    name: nameSchema,
    phone: phoneSchema,
    role: z.enum(["BUYER", "SELLER"]),
    shopName: z.string().trim().min(1).max(128).optional(),
  })
  .refine((data) => data.role !== "SELLER" || (data.shopName?.length ?? 0) > 0, {
    message: "卖家账号必须填写店铺名称",
    path: ["shopName"],
  });

export const accountIdParamSchema = z.object({
  accountId: z.coerce.number().int().positive(),
});

export const buyerIdParamSchema = z.object({
  buyerId: z.coerce.number().int().positive(),
});

export const sellerIdParamSchema = z.object({
  sellerId: z.coerce.number().int().positive(),
});

export const userStatusValueSchema = z.preprocess(
  (value) => {
    if (value === 0 || value === "0") {
      return 0;
    }
    if (value === 1 || value === "1") {
      return 1;
    }
    return value;
  },
  z.union([z.literal(0), z.literal(1)]),
);

export const updateStatusSchema = z.object({
  status: userStatusValueSchema,
});

const optionalStatusSchema = z.preprocess(
  (value) => {
    if (value === undefined || value === null || value === "") {
      return undefined;
    }
    if (value === 0 || value === "0") {
      return 0;
    }
    if (value === 1 || value === "1") {
      return 1;
    }
    return value;
  },
  z.union([z.literal(0), z.literal(1)]).optional(),
);

function toPositiveInt(value: unknown, fallback: number): number {
  if (typeof value === "number") {
    return Number.isInteger(value) && value >= 1 ? value : fallback;
  }
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    return Number.isInteger(parsed) && parsed >= 1 ? parsed : fallback;
  }
  return fallback;
}

export const pageQuerySchema = z
  .object({
    page: z.unknown().optional(),
    size: z.unknown().optional(),
    pageSize: z.unknown().optional(),
    keyword: z.unknown().optional(),
    status: optionalStatusSchema,
  })
  .transform((query) => ({
    page: toPositiveInt(query.page, 1),
    pageSize: Math.min(toPositiveInt(query.pageSize ?? query.size, 10), 100),
    keyword: typeof query.keyword === "string" ? query.keyword.trim() : "",
    status: query.status,
  }));

export const updateAccountStatusSchema = updateStatusSchema;

export const changePasswordSchema = z.object({
  oldPassword: z.string().min(1).max(64),
  newPassword: passwordSchema,
});

export const updateBuyerSchema = z.object({
  name: nameSchema.optional(),
  phone: phoneSchema.optional(),
  cooperationStatus: z.union([z.literal(1), z.literal(2)]).optional(),
});

export const updateSellerSchema = z.object({
  name: nameSchema.optional(),
  phone: phoneSchema.optional(),
  shopName: shopNameSchema.optional(),
});

export type LoginInput = z.infer<typeof loginSchema>;
export type RegisterBuyerInput = z.infer<typeof registerBuyerSchema>;
export type RegisterSellerInput = z.infer<typeof registerSellerSchema>;
export type CreateAccountInput = z.infer<typeof createAccountSchema>;
export type PageQuery = z.infer<typeof pageQuerySchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
export type UpdateBuyerInput = z.infer<typeof updateBuyerSchema>;
export type UpdateSellerInput = z.infer<typeof updateSellerSchema>;
