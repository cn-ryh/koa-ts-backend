import { z } from "zod";

const positiveIntInput = z.preprocess((value) => {
  if (typeof value === "string") {
    const trimmed = value.trim();

    if (/^\d+$/.test(trimmed)) {
      return Number(trimmed);
    }

    return value;
  }

  return value;
}, z.number().int().positive());

const optionalPositiveIntQuery = z.preprocess((value) => {
  if (typeof value === "string") {
    const trimmed = value.trim();

    if (/^\d+$/.test(trimmed)) {
      const parsed = Number(trimmed);

      if (Number.isSafeInteger(parsed) && parsed > 0) {
        return parsed;
      }
    }

    return undefined;
  }

  if (typeof value === "number" && Number.isSafeInteger(value) && value > 0) {
    return value;
  }

  return undefined;
}, z.number().int().positive().optional());

const orderStatusSchema = z.enum(["created", "paid", "cancelled"]);

export const createOrderSchema = z.object({
  productId: positiveIntInput,
  quantity: positiveIntInput,
});

export type CreateOrderInput = z.infer<typeof createOrderSchema>;

export const orderIdParamSchema = z.object({
  id: positiveIntInput,
});

export type OrderIdParam = z.infer<typeof orderIdParamSchema>;

export const listOrdersQuerySchema = z.object({
  page: optionalPositiveIntQuery,
  pageSize: optionalPositiveIntQuery,
  status: z.preprocess(
    (value) => (value === "" ? undefined : value),
    orderStatusSchema.optional(),
  ),
});

export type ListOrdersQuery = z.infer<typeof listOrdersQuerySchema>;
