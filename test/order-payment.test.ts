import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createApp } from "../src/app.js";
import { productService } from "../src/services/product.service.js";
import { resetStore, store } from "../src/store/store.js";
import type { OrderRecord } from "../src/store/types.js";
import { ErrorCode } from "../src/utils/error-codes.js";

const app = createApp();
const api = request(app.callback());

interface LoginBody {
  token: string;
  accountId: number;
  userId: number;
  role: "BUYER" | "SELLER";
  name: string;
}

async function login(account: string, password: string): Promise<LoginBody> {
  const response = await api.post("/api/accounts/login").send({ account, password });

  expect(response.status).toBe(200);
  expect(response.body.code).toBe(0);

  return response.body.data as LoginBody;
}

async function buyerLogin(): Promise<LoginBody> {
  return login("buyer", "buyer123");
}

async function sellerLogin(): Promise<LoginBody> {
  return login("seller", "seller123");
}

async function registerAndLoginBuyer(
  account = "buyer2",
  phone = "13900009999",
): Promise<LoginBody> {
  const registerResponse = await api.post("/api/buyers/register").send({
    account,
    password: "buyer123",
    name: "第二买家",
    phone,
  });

  expect(registerResponse.status).toBe(201);

  return login(account, "buyer123");
}

function auth(token: string): { Authorization: string } {
  return { Authorization: `Bearer ${token}` };
}

async function createOrder(
  token: string,
  input: { productId: number; quantity: number },
): Promise<request.Response> {
  return api.post("/api/orders").set(auth(token)).send(input);
}

function makeForeignOrder(id: number): OrderRecord {
  return {
    id,
    orderNo: `SO20261217${String(id).padStart(4, "0")}`,
    productId: 1,
    productTitle: "降噪蓝牙耳机 Pro",
    quantity: 1,
    unitPrice: 19900,
    totalAmount: 19900,
    status: "created",
    createdAt: "2026-12-17T00:00:00.000Z",
    paidAt: null,
    buyerId: 2,
    buyerAccountId: 2,
  };
}

beforeEach(() => {
  resetStore();
});

describe("order and payment auth guards", () => {
  it("returns 401 for unauthenticated order and payment requests", async () => {
    const orderList = await api.get("/api/orders");
    expect(orderList.status).toBe(401);
    expect(orderList.body.code).toBe(ErrorCode.UNAUTHORIZED);

    const orderCreate = await api.post("/api/orders").send({ productId: 1, quantity: 1 });
    expect(orderCreate.status).toBe(401);

    const orderDetail = await api.get("/api/orders/1");
    expect(orderDetail.status).toBe(401);

    const orderCancel = await api.post("/api/orders/2/cancel");
    expect(orderCancel.status).toBe(401);

    const paymentCreate = await api.post("/api/payments").send({ orderId: 2, method: "alipay" });
    expect(paymentCreate.status).toBe(401);

    const paymentDetail = await api.get("/api/payments/PAY202612170001");
    expect(paymentDetail.status).toBe(401);

    const paymentMockSuccess = await api.post("/api/payments/PAY202612170001/mock-success");
    expect(paymentMockSuccess.status).toBe(401);
  });

  it("returns 403 when a seller accesses buyer-only endpoints", async () => {
    const seller = await sellerLogin();

    const createResponse = await createOrder(seller.token, { productId: 1, quantity: 1 });
    expect(createResponse.status).toBe(403);
    expect(createResponse.body).toMatchObject({
      code: ErrorCode.FORBIDDEN,
      message: "仅买家可操作",
      data: null,
    });
    expect(store.orders).toHaveLength(2);
    expect(store.products.find((product) => product.id === 1)?.stock).toBe(12);

    const listResponse = await api.get("/api/orders").set(auth(seller.token));
    expect(listResponse.status).toBe(403);

    const paymentResponse = await api
      .post("/api/payments")
      .set(auth(seller.token))
      .send({ orderId: 2, method: "alipay" });
    expect(paymentResponse.status).toBe(403);
  });
});

describe("order creation", () => {
  it("creates an order with server-side pricing and deducts stock", async () => {
    const buyer = await buyerLogin();
    const response = await createOrder(buyer.token, { productId: 1, quantity: 2 });

    expect(response.status).toBe(201);
    expect(response.body.code).toBe(0);
    expect(response.body.data).toMatchObject({
      id: 3,
      productId: 1,
      productTitle: "降噪蓝牙耳机 Pro",
      quantity: 2,
      unitPrice: 19900,
      totalAmount: 39800,
      status: "created",
      paidAt: null,
    });
    expect(response.body.data.orderNo).toMatch(/^SO\d{12,}$/);
    expect(response.body.data.orderNo.endsWith("0003")).toBe(true);
    expect(response.body.data.createdAt).toBeTypeOf("string");
    expect(response.body.data).not.toHaveProperty("buyerId");
    expect(response.body.data).not.toHaveProperty("buyerAccountId");

    expect(store.orders).toHaveLength(3);
    expect(store.orders[2]).toMatchObject({
      id: 3,
      buyerId: 1,
      buyerAccountId: 1,
    });
    expect(store.products.find((product) => product.id === 1)?.stock).toBe(10);
  });

  it("ignores client-supplied price and totalAmount", async () => {
    const buyer = await buyerLogin();
    const response = await api
      .post("/api/orders")
      .set(auth(buyer.token))
      .send({ productId: 1, quantity: 2, price: 1, totalAmount: 1 });

    expect(response.status).toBe(201);
    expect(response.body.data.unitPrice).toBe(19900);
    expect(response.body.data.totalAmount).toBe(39800);
  });

  it("rejects invalid productId and quantity values", async () => {
    const buyer = await buyerLogin();
    const invalidBodies = [
      { productId: 1, quantity: 0 },
      { productId: 1, quantity: -1 },
      { productId: 1, quantity: 1.5 },
      { productId: 1, quantity: "1.5" },
      { productId: 1, quantity: "abc" },
      { productId: "1.5", quantity: 1 },
      { productId: 0, quantity: 1 },
    ];

    for (const body of invalidBodies) {
      const response = await api.post("/api/orders").set(auth(buyer.token)).send(body);

      expect(response.status).toBe(400);
      expect(response.body.code).toBe(ErrorCode.BAD_REQUEST);
    }

    expect(store.orders).toHaveLength(2);
    expect(store.products.find((product) => product.id === 1)?.stock).toBe(12);
  });

  it("rejects off-shelf, missing, and out-of-stock products without side effects", async () => {
    const buyer = await buyerLogin();

    const offShelf = await createOrder(buyer.token, { productId: 5, quantity: 1 });
    expect(offShelf.status).toBe(409);
    expect(offShelf.body.code).toBe(ErrorCode.PRODUCT_OFF_SHELF);
    expect(store.products.find((product) => product.id === 5)?.stock).toBe(6);

    const missing = await createOrder(buyer.token, { productId: 9999, quantity: 1 });
    expect(missing.status).toBe(404);
    expect(missing.body.code).toBe(ErrorCode.PRODUCT_NOT_FOUND);

    const noStock = await createOrder(buyer.token, { productId: 7, quantity: 2 });
    expect(noStock.status).toBe(409);
    expect(noStock.body.code).toBe(ErrorCode.STOCK_NOT_ENOUGH);
    expect(store.products.find((product) => product.id === 7)?.stock).toBe(1);

    expect(store.orders).toHaveLength(2);
  });

  it("keeps the product snapshot after the product changes", async () => {
    const buyer = await buyerLogin();
    const created = await createOrder(buyer.token, { productId: 1, quantity: 1 });
    expect(created.status).toBe(201);
    const orderId = created.body.data.id as number;

    const product = store.products.find((item) => item.id === 1);
    expect(product).toBeDefined();
    if (product) {
      product.price = 1;
      product.title = "改价后的商品";
      product.status = "off";
    }

    const detail = await api.get(`/api/orders/${orderId}`).set(auth(buyer.token));
    expect(detail.status).toBe(200);
    expect(detail.body.data).toMatchObject({
      id: orderId,
      productTitle: "降噪蓝牙耳机 Pro",
      unitPrice: 19900,
      totalAmount: 19900,
    });
  });
});

describe("order queries and cancel", () => {
  it("lists only the current buyer's orders with pagination and status filter", async () => {
    const buyer = await buyerLogin();
    store.orders.push(makeForeignOrder(99));

    const all = await api.get("/api/orders").set(auth(buyer.token));
    expect(all.status).toBe(200);
    expect(all.body.data.total).toBe(2);
    expect(all.body.data.page).toBe(1);
    expect(all.body.data.pageSize).toBe(10);
    expect(all.body.data.items.map((item: { id: number }) => item.id)).toEqual([2, 1]);

    const paid = await api
      .get("/api/orders")
      .query({ status: "paid" })
      .set(auth(buyer.token));
    expect(paid.status).toBe(200);
    expect(paid.body.data.total).toBe(1);
    expect(paid.body.data.items[0]).toMatchObject({ id: 1, status: "paid" });
    expect(paid.body.data.items[0].paidAt).toBe("2026-11-15T02:10:20.000Z");

    const created = await api
      .get("/api/orders")
      .query({ status: "created" })
      .set(auth(buyer.token));
    expect(created.status).toBe(200);
    expect(created.body.data.items.map((item: { id: number }) => item.id)).toEqual([2]);

    const cancelled = await api
      .get("/api/orders")
      .query({ status: "cancelled" })
      .set(auth(buyer.token));
    expect(cancelled.status).toBe(200);
    expect(cancelled.body.data.total).toBe(0);
    expect(cancelled.body.data.items).toEqual([]);

    const pageOne = await api
      .get("/api/orders")
      .query({ page: 1, pageSize: 1 })
      .set(auth(buyer.token));
    expect(pageOne.body.data).toMatchObject({ total: 2, page: 1, pageSize: 1 });
    expect(pageOne.body.data.items.map((item: { id: number }) => item.id)).toEqual([2]);

    const pageTwo = await api
      .get("/api/orders")
      .query({ page: 2, pageSize: 1 })
      .set(auth(buyer.token));
    expect(pageTwo.body.data.items.map((item: { id: number }) => item.id)).toEqual([1]);

    const fallback = await api
      .get("/api/orders")
      .query({ page: "abc", pageSize: -5 })
      .set(auth(buyer.token));
    expect(fallback.body.data).toMatchObject({ page: 1, pageSize: 10 });

    const clamped = await api
      .get("/api/orders")
      .query({ pageSize: 100 })
      .set(auth(buyer.token));
    expect(clamped.body.data.pageSize).toBe(50);

    const badStatus = await api
      .get("/api/orders")
      .query({ status: "unknown" })
      .set(auth(buyer.token));
    expect(badStatus.status).toBe(400);
  });

  it("returns order detail and enforces ownership and id validation", async () => {
    const buyer = await buyerLogin();
    store.orders.push(makeForeignOrder(99));

    const seedOrder = await api.get("/api/orders/2").set(auth(buyer.token));
    expect(seedOrder.status).toBe(200);
    expect(seedOrder.body.data).toMatchObject({
      id: 2,
      orderNo: "SO202611180001",
      productId: 9,
      status: "created",
    });

    const missing = await api.get("/api/orders/9999").set(auth(buyer.token));
    expect(missing.status).toBe(404);
    expect(missing.body).toMatchObject({
      code: ErrorCode.ORDER_NOT_FOUND,
      message: "订单不存在",
    });

    const foreign = await api.get("/api/orders/99").set(auth(buyer.token));
    expect(foreign.status).toBe(403);
    expect(foreign.body.code).toBe(ErrorCode.FORBIDDEN);

    const invalidId = await api.get("/api/orders/abc").set(auth(buyer.token));
    expect(invalidId.status).toBe(400);
    expect(invalidId.body.code).toBe(ErrorCode.BAD_REQUEST);

    const invalidDecimalId = await api.get("/api/orders/1.5").set(auth(buyer.token));
    expect(invalidDecimalId.status).toBe(400);
  });

  it("cancels an unpaid order, restores stock, and blocks invalid transitions", async () => {
    const buyer = await buyerLogin();
    const created = await createOrder(buyer.token, { productId: 1, quantity: 2 });
    expect(created.status).toBe(201);
    const orderId = created.body.data.id as number;
    expect(store.products.find((product) => product.id === 1)?.stock).toBe(10);

    const cancelled = await api.post(`/api/orders/${orderId}/cancel`).set(auth(buyer.token));
    expect(cancelled.status).toBe(200);
    expect(cancelled.body.data).toMatchObject({ id: orderId, status: "cancelled" });
    expect(store.products.find((product) => product.id === 1)?.stock).toBe(12);

    const cancelAgain = await api.post(`/api/orders/${orderId}/cancel`).set(auth(buyer.token));
    expect(cancelAgain.status).toBe(409);
    expect(cancelAgain.body).toMatchObject({
      code: ErrorCode.INVALID_STATUS,
      message: "当前订单状态不允许取消",
    });
    expect(store.products.find((product) => product.id === 1)?.stock).toBe(12);

    const cancelPaid = await api.post("/api/orders/1/cancel").set(auth(buyer.token));
    expect(cancelPaid.status).toBe(409);
    expect(cancelPaid.body.code).toBe(ErrorCode.INVALID_STATUS);
    expect(store.orders.find((order) => order.id === 1)?.status).toBe("paid");

    const cancelMissing = await api.post("/api/orders/9999/cancel").set(auth(buyer.token));
    expect(cancelMissing.status).toBe(404);
    expect(cancelMissing.body.code).toBe(ErrorCode.ORDER_NOT_FOUND);

    store.orders.push(makeForeignOrder(99));
    const cancelForeign = await api.post("/api/orders/99/cancel").set(auth(buyer.token));
    expect(cancelForeign.status).toBe(403);
  });
});

describe("payment creation and idempotency", () => {
  it("creates a processing payment and reuses it on repeated requests", async () => {
    const buyer = await buyerLogin();
    const createdOrder = await createOrder(buyer.token, { productId: 1, quantity: 1 });
    expect(createdOrder.status).toBe(201);
    const orderId = createdOrder.body.data.id as number;

    const first = await api
      .post("/api/payments")
      .set(auth(buyer.token))
      .send({ orderId, method: "alipay" });
    expect(first.status).toBe(200);
    expect(first.body.data).toMatchObject({
      orderId,
      amount: 19900,
      method: "alipay",
      status: "processing",
      paidAt: null,
    });
    expect(first.body.data.paymentId).toMatch(/^PAY\d{12,}$/);
    expect(first.body.data.paymentId.endsWith("0001")).toBe(true);
    expect(store.payments).toHaveLength(1);

    const second = await api
      .post("/api/payments")
      .set(auth(buyer.token))
      .send({ orderId, method: "wechat" });
    expect(second.status).toBe(200);
    expect(second.body.data.paymentId).toBe(first.body.data.paymentId);
    expect(store.payments).toHaveLength(1);
    expect(store.payments.filter((payment) => payment.orderId === orderId)).toHaveLength(1);
  });

  it("rejects invalid methods, missing orders, paid orders, cancelled orders, and foreign orders", async () => {
    const buyer = await buyerLogin();
    const createdOrder = await createOrder(buyer.token, { productId: 1, quantity: 1 });
    const orderId = createdOrder.body.data.id as number;

    const badMethod = await api
      .post("/api/payments")
      .set(auth(buyer.token))
      .send({ orderId, method: "paypal" });
    expect(badMethod.status).toBe(400);
    expect(badMethod.body).toMatchObject({
      code: ErrorCode.INVALID_PAYMENT_METHOD,
      message: "支付方式只能是 alipay 或 wechat",
    });
    expect(store.payments).toHaveLength(0);

    const missingMethod = await api
      .post("/api/payments")
      .set(auth(buyer.token))
      .send({ orderId });
    expect(missingMethod.status).toBe(400);
    expect(missingMethod.body.message).toBe("支付方式只能是 alipay 或 wechat");

    const missingOrder = await api
      .post("/api/payments")
      .set(auth(buyer.token))
      .send({ orderId: 9999, method: "alipay" });
    expect(missingOrder.status).toBe(404);
    expect(missingOrder.body.code).toBe(ErrorCode.ORDER_NOT_FOUND);

    const alreadyPaid = await api
      .post("/api/payments")
      .set(auth(buyer.token))
      .send({ orderId: 1, method: "alipay" });
    expect(alreadyPaid.status).toBe(409);
    expect(alreadyPaid.body).toMatchObject({
      code: ErrorCode.ORDER_ALREADY_PAID,
      message: "订单已支付，请勿重复支付",
    });

    const cancelResponse = await api.post("/api/orders/2/cancel").set(auth(buyer.token));
    expect(cancelResponse.status).toBe(200);
    const cancelledOrder = await api
      .post("/api/payments")
      .set(auth(buyer.token))
      .send({ orderId: 2, method: "alipay" });
    expect(cancelledOrder.status).toBe(409);
    expect(cancelledOrder.body).toMatchObject({
      code: ErrorCode.INVALID_STATUS,
      message: "当前订单状态不允许支付",
    });

    store.orders.push(makeForeignOrder(99));
    const foreignOrder = await api
      .post("/api/payments")
      .set(auth(buyer.token))
      .send({ orderId: 99, method: "alipay" });
    expect(foreignOrder.status).toBe(403);

    const invalidOrderId = await api
      .post("/api/payments")
      .set(auth(buyer.token))
      .send({ orderId: "1.5", method: "alipay" });
    expect(invalidOrderId.status).toBe(400);

    expect(store.payments).toHaveLength(0);
  });
});

describe("payment polling and mock success", () => {
  it("completes payment after the delay and updates the order once", async () => {
    const buyer = await buyerLogin();
    const createdOrder = await createOrder(buyer.token, { productId: 1, quantity: 1 });
    const orderId = createdOrder.body.data.id as number;
    const createdPayment = await api
      .post("/api/payments")
      .set(auth(buyer.token))
      .send({ orderId, method: "alipay" });
    const paymentId = createdPayment.body.data.paymentId as string;

    const processing = await api.get(`/api/payments/${paymentId}`).set(auth(buyer.token));
    expect(processing.status).toBe(200);
    expect(processing.body.data).toMatchObject({ status: "processing", paidAt: null });
    expect(store.orders.find((order) => order.id === orderId)?.status).toBe("created");

    const paymentRecord = store.payments[0];
    expect(paymentRecord).toBeDefined();
    if (paymentRecord) {
      paymentRecord.startedAt = Date.now() - 999999;
    }

    const paid = await api.get(`/api/payments/${paymentId}`).set(auth(buyer.token));
    expect(paid.status).toBe(200);
    expect(paid.body.data).toMatchObject({ paymentId, orderId, status: "paid" });
    expect(paid.body.data.paidAt).toBeTypeOf("string");

    const orderRecord = store.orders.find((order) => order.id === orderId);
    expect(orderRecord?.status).toBe("paid");
    expect(orderRecord?.paidAt).toBeTypeOf("string");
    expect(orderRecord?.paidAt).toBe(paid.body.data.paidAt);

    const orderDetail = await api.get(`/api/orders/${orderId}`).set(auth(buyer.token));
    expect(orderDetail.body.data).toMatchObject({
      status: "paid",
      paidAt: paid.body.data.paidAt,
    });

    const paidAgain = await api.get(`/api/payments/${paymentId}`).set(auth(buyer.token));
    expect(paidAgain.status).toBe(200);
    expect(paidAgain.body.data.status).toBe("paid");
    expect(paidAgain.body.data.paidAt).toBe(paid.body.data.paidAt);
  });

  it("validates paymentId lookup and ownership", async () => {
    const buyer = await buyerLogin();
    const otherBuyer = await registerAndLoginBuyer();
    const createdOrder = await createOrder(buyer.token, { productId: 1, quantity: 1 });
    const orderId = createdOrder.body.data.id as number;
    const createdPayment = await api
      .post("/api/payments")
      .set(auth(buyer.token))
      .send({ orderId, method: "alipay" });
    const paymentId = createdPayment.body.data.paymentId as string;

    const missing = await api.get("/api/payments/PAY999999999999").set(auth(buyer.token));
    expect(missing.status).toBe(404);
    expect(missing.body).toMatchObject({
      code: ErrorCode.PAYMENT_NOT_FOUND,
      message: "支付单不存在",
    });

    const invalid = await api.get("/api/payments/bad-id!").set(auth(buyer.token));
    expect(invalid.status).toBe(400);
    expect(invalid.body.code).toBe(ErrorCode.BAD_REQUEST);

    const foreign = await api.get(`/api/payments/${paymentId}`).set(auth(otherBuyer.token));
    expect(foreign.status).toBe(403);
    expect(foreign.body.code).toBe(ErrorCode.FORBIDDEN);

    const foreignSuccess = await api
      .post(`/api/payments/${paymentId}/mock-success`)
      .set(auth(otherBuyer.token));
    expect(foreignSuccess.status).toBe(403);

    const missingSuccess = await api
      .post("/api/payments/PAY999999999999/mock-success")
      .set(auth(buyer.token));
    expect(missingSuccess.status).toBe(404);
    expect(missingSuccess.body.code).toBe(ErrorCode.PAYMENT_NOT_FOUND);
  });

  it("marks payment as paid via mock-success idempotently", async () => {
    const buyer = await buyerLogin();
    const createdOrder = await createOrder(buyer.token, { productId: 1, quantity: 1 });
    const orderId = createdOrder.body.data.id as number;
    const createdPayment = await api
      .post("/api/payments")
      .set(auth(buyer.token))
      .send({ orderId, method: "wechat" });
    const paymentId = createdPayment.body.data.paymentId as string;

    const first = await api
      .post(`/api/payments/${paymentId}/mock-success`)
      .set(auth(buyer.token));
    expect(first.status).toBe(200);
    expect(first.body.data).toMatchObject({
      paymentId,
      orderId,
      status: "paid",
      method: "wechat",
    });
    expect(first.body.data.paidAt).toBeTypeOf("string");

    const orderRecord = store.orders.find((order) => order.id === orderId);
    expect(orderRecord?.status).toBe("paid");
    expect(orderRecord?.paidAt).toBe(first.body.data.paidAt);

    const second = await api
      .post(`/api/payments/${paymentId}/mock-success`)
      .set(auth(buyer.token));
    expect(second.status).toBe(200);
    expect(second.body.data.status).toBe("paid");
    expect(second.body.data.paidAt).toBe(first.body.data.paidAt);
    expect(store.payments).toHaveLength(1);
  });

  it("rejects mock-success for failed payments without mutating state", async () => {
    const buyer = await buyerLogin();
    const createdOrder = await createOrder(buyer.token, { productId: 1, quantity: 1 });
    const orderId = createdOrder.body.data.id as number;
    const createdPayment = await api
      .post("/api/payments")
      .set(auth(buyer.token))
      .send({ orderId, method: "alipay" });
    const paymentId = createdPayment.body.data.paymentId as string;

    const paymentRecord = store.payments[0];
    expect(paymentRecord).toBeDefined();
    if (paymentRecord) {
      paymentRecord.status = "failed";
    }

    const response = await api
      .post(`/api/payments/${paymentId}/mock-success`)
      .set(auth(buyer.token));
    expect(response.status).toBe(409);
    expect(response.body).toMatchObject({
      code: ErrorCode.INVALID_STATUS,
      message: "失败支付单不可转为成功",
    });
    expect(store.payments[0]?.status).toBe("failed");
    expect(store.orders.find((order) => order.id === orderId)?.status).toBe("created");
  });
});

describe("concurrency and compensation", () => {
  it("prevents overselling when 10 orders race for the last item", async () => {
    const buyer = await buyerLogin();
    const requests = Array.from({ length: 10 }, () =>
      createOrder(buyer.token, { productId: 7, quantity: 1 }),
    );

    const settled = await Promise.allSettled(requests);
    const responses = settled
      .filter((result): result is PromiseFulfilledResult<request.Response> => {
        return result.status === "fulfilled";
      })
      .map((result) => result.value);

    expect(responses).toHaveLength(10);

    const successes = responses.filter((response) => response.status === 201);
    const conflicts = responses.filter((response) => response.status === 409);

    expect(successes).toHaveLength(1);
    expect(conflicts).toHaveLength(9);
    for (const conflict of conflicts) {
      expect(conflict.body.code).toBe(ErrorCode.STOCK_NOT_ENOUGH);
    }

    expect(store.products.find((product) => product.id === 7)?.stock).toBe(0);
    expect(store.orders).toHaveLength(3);
    expect(successes[0]?.body.data).toMatchObject({
      productId: 7,
      quantity: 1,
      unitPrice: 25900,
      totalAmount: 25900,
    });
  });

  it("restores stock when order generation fails after stock deduction", async () => {
    const buyer = await buyerLogin();
    const product = store.products.find((item) => item.id === 1);
    expect(product).toBeDefined();
    if (product) {
      product.price = Number.MAX_SAFE_INTEGER;
    }

    const restoreSpy = vi.spyOn(productService, "restoreStock");
    const response = await createOrder(buyer.token, { productId: 1, quantity: 2 });

    expect(response.status).toBe(400);
    expect(response.body.code).toBe(ErrorCode.BAD_REQUEST);
    expect(restoreSpy).toHaveBeenCalledTimes(1);
    expect(restoreSpy).toHaveBeenCalledWith(1, 2);
    expect(store.products.find((item) => item.id === 1)?.stock).toBe(12);
    expect(store.orders).toHaveLength(2);
  });
});
