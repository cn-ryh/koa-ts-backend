import { env } from "../config/env.js";
import { findOwnedOrder } from "./order.service.js";
import { store } from "../store/store.js";
import type { PaymentMethod, PaymentRecord, PaymentStatus } from "../store/types.js";
import { AppError } from "../utils/app-error.js";
import { ErrorCode } from "../utils/error-codes.js";

export interface PaymentView {
  paymentId: string;
  orderId: number;
  amount: number;
  method: PaymentMethod;
  status: PaymentStatus;
  paidAt: string | null;
}

export interface CreatePaymentServiceInput {
  orderId: number;
  method: PaymentMethod;
}

function formatDateCompact(date: Date): string {
  const year = String(date.getUTCFullYear());
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");

  return `${year}${month}${day}`;
}

function generatePaymentId(now: Date): string {
  const datePart = formatDateCompact(now);

  for (;;) {
    const seq = store.nextPaymentSeq();
    const paymentId = `PAY${datePart}${String(seq).padStart(4, "0")}`;

    if (!store.payments.some((payment) => payment.paymentId === paymentId)) {
      return paymentId;
    }
  }
}

function toPaymentView(payment: PaymentRecord): PaymentView {
  return {
    paymentId: payment.paymentId,
    orderId: payment.orderId,
    amount: payment.amount,
    method: payment.method,
    status: payment.status,
    paidAt: payment.paidAt,
  };
}

function findOwnedPayment(paymentId: string, buyerAccountId: number): PaymentRecord {
  const payment = store.payments.find((item) => item.paymentId === paymentId);

  if (!payment) {
    throw new AppError(404, ErrorCode.PAYMENT_NOT_FOUND, "支付单不存在");
  }

  const order = store.orders.find((item) => item.id === payment.orderId);

  if (!order) {
    throw new AppError(404, ErrorCode.ORDER_NOT_FOUND, "订单不存在");
  }

  if (order.buyerAccountId !== buyerAccountId) {
    throw new AppError(403, ErrorCode.FORBIDDEN, "无权操作该支付单");
  }

  return payment;
}

export const paymentService = {
  createPayment(input: CreatePaymentServiceInput, buyerAccountId: number): PaymentView {
    const order = findOwnedOrder(input.orderId, buyerAccountId);

    if (order.status === "paid") {
      throw new AppError(409, ErrorCode.ORDER_ALREADY_PAID, "订单已支付，请勿重复支付");
    }

    if (order.status === "cancelled") {
      throw new AppError(409, ErrorCode.INVALID_STATUS, "当前订单状态不允许支付");
    }

    const existing = store.payments.find((payment) => payment.orderId === order.id);

    if (existing) {
      if (existing.status === "processing") {
        return toPaymentView(existing);
      }

      if (existing.status === "paid") {
        throw new AppError(409, ErrorCode.ORDER_ALREADY_PAID, "订单已支付，请勿重复支付");
      }

      throw new AppError(409, ErrorCode.INVALID_STATUS, "支付单已失败，无法继续支付");
    }

    const now = new Date();
    const payment: PaymentRecord = {
      paymentId: generatePaymentId(now),
      orderId: order.id,
      amount: order.totalAmount,
      method: input.method,
      status: "processing",
      createdAt: now.toISOString(),
      startedAt: now.getTime(),
      paidAt: null,
    };

    store.payments.push(payment);

    return toPaymentView(payment);
  },

  getPayment(paymentId: string, buyerAccountId: number): PaymentView {
    const payment = findOwnedPayment(paymentId, buyerAccountId);
    const order = store.orders.find((item) => item.id === payment.orderId);

    if (!order) {
      throw new AppError(404, ErrorCode.ORDER_NOT_FOUND, "订单不存在");
    }

    if (
      payment.status === "processing" &&
      Date.now() - payment.startedAt >= env.PAYMENT_DELAY_MS &&
      order.status === "created"
    ) {
      const nowIso = new Date().toISOString();
      payment.status = "paid";
      payment.paidAt = nowIso;
      order.status = "paid";
      order.paidAt = nowIso;
    }

    return toPaymentView(payment);
  },

  mockSuccess(paymentId: string, buyerAccountId: number): PaymentView {
    const payment = findOwnedPayment(paymentId, buyerAccountId);
    const order = store.orders.find((item) => item.id === payment.orderId);

    if (!order) {
      throw new AppError(404, ErrorCode.ORDER_NOT_FOUND, "订单不存在");
    }

    if (payment.status === "paid") {
      return toPaymentView(payment);
    }

    if (payment.status === "failed") {
      throw new AppError(409, ErrorCode.INVALID_STATUS, "失败支付单不可转为成功");
    }

    if (order.status !== "created") {
      throw new AppError(409, ErrorCode.INVALID_STATUS, "当前订单状态不允许支付");
    }

    const nowIso = new Date().toISOString();
    payment.status = "paid";
    payment.paidAt = nowIso;
    order.status = "paid";
    order.paidAt = nowIso;

    return toPaymentView(payment);
  },
};
