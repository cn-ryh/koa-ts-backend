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

export const createPaymentSchema = z.object({
  orderId: positiveIntInput,
  method: z.unknown().optional(),
});

export type CreatePaymentInput = z.infer<typeof createPaymentSchema>;

export const paymentIdParamSchema = z.object({
  paymentId: z
    .string()
    .min(1)
    .max(64)
    .regex(/^[A-Za-z0-9]+$/, "支付单号格式不合法"),
});

export type PaymentIdParam = z.infer<typeof paymentIdParamSchema>;
