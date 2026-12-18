import { logger } from "../config/logger.js";
import type { CreateOrderInput } from "../schemas/order.schema.js";
import { productService } from "./product.service.js";
import { store } from "../store/store.js";
import type { OrderRecord, OrderStatus } from "../store/types.js";
import { AppError } from "../utils/app-error.js";
import { ErrorCode } from "../utils/error-codes.js";

export interface OrderView {
  id: number;
  orderNo: string;
  productId: number;
  productTitle: string;
  quantity: number;
  unitPrice: number;
  totalAmount: number;
  status: OrderStatus;
  createdAt: string;
  paidAt: string | null;
}

export interface OrderBuyerContext {
  accountId: number;
  userId: number;
}

export interface ListOrdersOptions {
  page: number;
  pageSize: number;
  status?: OrderStatus;
}

export interface OrderPageResult {
  total: number;
  page: number;
  pageSize: number;
  items: OrderView[];
}

function formatDateCompact(date: Date): string {
  const year = String(date.getUTCFullYear());
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");

  return `${year}${month}${day}`;
}

function generateOrderIdentity(now: Date): { id: number; orderNo: string } {
  const datePart = formatDateCompact(now);

  for (;;) {
    const id = store.nextOrderId();
    const orderNo = `SO${datePart}${String(id).padStart(4, "0")}`;

    if (!store.orders.some((order) => order.orderNo === orderNo)) {
      return { id, orderNo };
    }
  }
}

function toOrderView(order: OrderRecord): OrderView {
  return {
    id: order.id,
    orderNo: order.orderNo,
    productId: order.productId,
    productTitle: order.productTitle,
    quantity: order.quantity,
    unitPrice: order.unitPrice,
    totalAmount: order.totalAmount,
    status: order.status,
    createdAt: order.createdAt,
    paidAt: order.paidAt,
  };
}

function findOwnedOrder(orderId: number, buyerAccountId: number): OrderRecord {
  const order = store.orders.find((item) => item.id === orderId);

  if (!order) {
    throw new AppError(404, ErrorCode.ORDER_NOT_FOUND, "订单不存在");
  }

  if (order.buyerAccountId !== buyerAccountId) {
    throw new AppError(403, ErrorCode.FORBIDDEN, "无权操作该订单");
  }

  return order;
}

function normalizePositive(value: number | undefined, fallback: number): number {
  if (value === undefined || !Number.isSafeInteger(value) || value <= 0) {
    return fallback;
  }

  return value;
}

export const orderService = {
  createOrder(input: CreateOrderInput, buyer: OrderBuyerContext): OrderView {
    const product = productService.deductStock(input.productId, input.quantity);

    try {
      const unitPrice = product.price;
      const totalAmount = unitPrice * input.quantity;

      if (
        !Number.isSafeInteger(unitPrice) ||
        !Number.isSafeInteger(totalAmount) ||
        totalAmount < 0
      ) {
        throw new AppError(400, ErrorCode.BAD_REQUEST, "订单金额超出安全整数范围");
      }

      const now = new Date();
      const { id, orderNo } = generateOrderIdentity(now);
      const order: OrderRecord = {
        id,
        orderNo,
        productId: product.id,
        productTitle: product.title,
        quantity: input.quantity,
        unitPrice,
        totalAmount,
        status: "created",
        createdAt: now.toISOString(),
        paidAt: null,
        buyerId: buyer.userId,
        buyerAccountId: buyer.accountId,
      };

      store.orders.push(order);

      return toOrderView(order);
    } catch (error) {
      let compensationFailed = false;

      try {
        productService.restoreStock(input.productId, input.quantity);
      } catch (restoreError) {
        compensationFailed = true;
        logger.error(
          {
            err: restoreError,
            productId: input.productId,
            quantity: input.quantity,
          },
          "订单生成失败后回补库存失败",
        );
      }

      logger.error(
        {
          err: error,
          productId: input.productId,
          quantity: input.quantity,
          compensationFailed,
        },
        "订单生成失败，已回补商品库存",
      );

      throw error;
    }
  },

  listOrders(buyerAccountId: number, options: ListOrdersOptions): OrderPageResult {
    const page = normalizePositive(options.page, 1);
    const pageSize = Math.min(normalizePositive(options.pageSize, 10), 50);

    const filtered = store.orders
      .filter((order) => order.buyerAccountId === buyerAccountId)
      .filter((order) => (options.status ? order.status === options.status : true))
      .sort((left, right) => right.id - left.id);

    const start = (page - 1) * pageSize;
    const items = filtered.slice(start, start + pageSize).map(toOrderView);

    return {
      total: filtered.length,
      page,
      pageSize,
      items,
    };
  },

  getOrderById(orderId: number, buyerAccountId: number): OrderView {
    const order = findOwnedOrder(orderId, buyerAccountId);

    return toOrderView(order);
  },

  cancelOrder(orderId: number, buyerAccountId: number): OrderView {
    const order = findOwnedOrder(orderId, buyerAccountId);

    if (order.status !== "created") {
      throw new AppError(409, ErrorCode.INVALID_STATUS, "当前订单状态不允许取消");
    }

    productService.restoreStock(order.productId, order.quantity);
    order.status = "cancelled";

    return toOrderView(order);
  },
};

export { findOwnedOrder, toOrderView };
