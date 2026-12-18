import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { resetStore, store } from "../src/store/store.js";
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

interface ProductBody {
  id: number;
  title: string;
  price: number;
  stock: number;
  category: string;
  status: "on" | "off";
  sellerName: string;
  description: string;
}

interface OrderBody {
  id: number;
  orderNo: string;
  productId: number;
  productTitle: string;
  quantity: number;
  unitPrice: number;
  totalAmount: number;
  status: "created" | "paid" | "cancelled";
  createdAt: string;
  paidAt: string | null;
}

interface PaymentBody {
  paymentId: string;
  orderId: number;
  amount: number;
  method: "alipay" | "wechat";
  status: "processing" | "paid" | "failed";
  paidAt: string | null;
}

function auth(token: string): { Authorization: string } {
  return { Authorization: `Bearer ${token}` };
}

async function login(account: string, password: string): Promise<LoginBody> {
  const response = await api.post("/api/accounts/login").send({ account, password });

  expect(response.status).toBe(200);
  expect(response.body.code).toBe(0);

  return response.body.data as LoginBody;
}

async function registerBuyer(account: string, phone: string): Promise<void> {
  const response = await api.post("/api/buyers/register").send({
    account,
    password: "buyer123456",
    name: `买家_${account}`,
    phone,
  });

  expect(response.status).toBe(201);
}

async function registerAndLoginBuyer(account: string, phone: string): Promise<LoginBody> {
  await registerBuyer(account, phone);
  return login(account, "buyer123456");
}

async function createOrder(
  token: string,
  input: { productId: number; quantity: number },
): Promise<request.Response> {
  return api.post("/api/orders").set(auth(token)).send(input);
}

beforeEach(() => {
  resetStore();
});

describe("public catalog browsing", () => {
  it("browses categories, paginated products, and product detail without login", async () => {
    const categories = await api.get("/api/categories");
    expect(categories.status).toBe(200);
    expect(categories.body).toEqual({
      code: 0,
      message: "ok",
      data: ["数码", "图书", "服饰", "食品", "文具"],
    });

    const page = await api
      .get("/api/products")
      .query({ page: 1, pageSize: 8, status: "on", category: "图书" });
    expect(page.status).toBe(200);
    expect(page.body.code).toBe(0);
    expect(page.body.data.total).toBe(5);
    expect(page.body.data.page).toBe(1);
    expect(page.body.data.pageSize).toBe(8);
    expect(page.body.data.items).toHaveLength(5);

    const first = page.body.data.items[0] as ProductBody;
    expect(Object.keys(first).sort()).toEqual([
      "category",
      "description",
      "id",
      "price",
      "sellerName",
      "status",
      "stock",
      "title",
    ]);
    expect(first.category).toBe("图书");
    expect(first.status).toBe("on");

    const detail = await api.get("/api/products/1");
    expect(detail.status).toBe(200);
    expect(detail.body.data).toMatchObject({
      id: 1,
      title: "降噪蓝牙耳机 Pro",
      price: 19900,
      stock: 12,
      category: "数码",
      status: "on",
      sellerName: "校园数码铺",
      description: "主动降噪，续航 30 小时，适合图书馆使用。",
    });
    expect(detail.body.data).not.toHaveProperty("sellerId");

    const search = await api.get("/api/products").query({ keyword: "考研" });
    expect(search.status).toBe(200);
    expect(search.body.data.total).toBe(2);
    expect(search.body.data.items.map((item: ProductBody) => item.id)).toEqual([2, 12]);

    const missing = await api.get("/api/products/99999");
    expect(missing.status).toBe(404);
    expect(missing.body).toMatchObject({
      code: ErrorCode.PRODUCT_NOT_FOUND,
      message: "商品不存在",
      data: null,
    });
  });
});

describe("buyer registration, ordering, and payment loop", () => {
  it("completes register -> login -> profile -> order -> payment polling -> paid", async () => {
    const registerResponse = await api.post("/api/buyers/register").send({
      account: "e2e_buyer",
      password: "buyer123456",
      name: "端到端买家",
      phone: "13912345678",
    });

    expect(registerResponse.status).toBe(201);
    expect(registerResponse.body.code).toBe(0);
    expect(registerResponse.body.data).toMatchObject({
      accountId: 3,
      buyerId: 2,
      account: "e2e_buyer",
      name: "端到端买家",
      phone: "139****5678",
      role: "BUYER",
      status: 1,
    });
    expect(JSON.stringify(registerResponse.body)).not.toContain("buyer123456");
    expect(JSON.stringify(registerResponse.body)).not.toContain("passwordHash");

    const buyer = await login("e2e_buyer", "buyer123456");
    expect(Object.keys(buyer).sort()).toEqual([
      "accountId",
      "name",
      "role",
      "token",
      "userId",
    ]);
    expect(buyer).toMatchObject({
      accountId: 3,
      userId: 2,
      role: "BUYER",
      name: "端到端买家",
    });

    const accountDetail = await api.get(`/api/accounts/${buyer.accountId}`).set(auth(buyer.token));
    expect(accountDetail.status).toBe(200);
    expect(accountDetail.body.data).toMatchObject({
      accountId: 3,
      account: "e2e_buyer",
      name: "端到端买家",
      phone: "139****5678",
      role: "BUYER",
      status: 1,
    });
    expect(accountDetail.body.data).not.toHaveProperty("passwordHash");
    expect(JSON.stringify(accountDetail.body)).not.toContain("13912345678");

    const buyerDetail = await api.get(`/api/buyers/${buyer.userId}`).set(auth(buyer.token));
    expect(buyerDetail.status).toBe(200);
    expect(buyerDetail.body.data).toMatchObject({
      id: 2,
      accountId: 3,
      account: "e2e_buyer",
      name: "端到端买家",
      phone: "139****5678",
      status: 1,
      cooperationStatus: 1,
    });
    expect(buyerDetail.body.data).not.toHaveProperty("passwordHash");

    const orderResponse = await createOrder(buyer.token, { productId: 2, quantity: 2 });
    expect(orderResponse.status).toBe(201);
    expect(orderResponse.body.code).toBe(0);
    const order = orderResponse.body.data as OrderBody;
    expect(order).toMatchObject({
      productId: 2,
      productTitle: "考研数学复习全书",
      quantity: 2,
      unitPrice: 4990,
      totalAmount: 9980,
      status: "created",
      paidAt: null,
    });
    expect(order.orderNo).toMatch(/^SO\d{12,}$/);
    expect(JSON.stringify(orderResponse.body)).not.toContain("buyerAccountId");

    const productAfterOrder = await api.get("/api/products/2");
    expect(productAfterOrder.body.data.stock).toBe(28);

    const orderList = await api.get("/api/orders").set(auth(buyer.token));
    expect(orderList.status).toBe(200);
    expect(orderList.body.data).toMatchObject({ total: 1, page: 1, pageSize: 10 });
    expect(orderList.body.data.items[0]).toMatchObject({
      id: order.id,
      orderNo: order.orderNo,
      status: "created",
    });

    const orderDetail = await api.get(`/api/orders/${order.id}`).set(auth(buyer.token));
    expect(orderDetail.status).toBe(200);
    expect(orderDetail.body.data).toEqual(order);

    const firstPayment = await api
      .post("/api/payments")
      .set(auth(buyer.token))
      .send({ orderId: order.id, method: "alipay" });
    expect(firstPayment.status).toBe(200);
    const payment = firstPayment.body.data as PaymentBody;
    expect(payment).toMatchObject({
      orderId: order.id,
      amount: 9980,
      method: "alipay",
      status: "processing",
      paidAt: null,
    });
    expect(payment.paymentId).toMatch(/^PAY\d+$/);

    const duplicatePayment = await api
      .post("/api/payments")
      .set(auth(buyer.token))
      .send({ orderId: order.id, method: "wechat" });
    expect(duplicatePayment.status).toBe(200);
    expect(duplicatePayment.body.data.paymentId).toBe(payment.paymentId);
    expect(duplicatePayment.body.data.method).toBe("alipay");
    expect(store.payments).toHaveLength(1);

    const processing = await api
      .get(`/api/payments/${payment.paymentId}`)
      .set(auth(buyer.token));
    expect(processing.status).toBe(200);
    expect(processing.body.data).toMatchObject({ status: "processing", paidAt: null });

    // Simulate the configured payment delay elapsing, then poll again.
    const paymentRecord = store.payments[0];
    expect(paymentRecord).toBeDefined();
    if (paymentRecord) {
      paymentRecord.startedAt = Date.now() - 60_000;
    }

    const paidPayment = await api
      .get(`/api/payments/${payment.paymentId}`)
      .set(auth(buyer.token));
    expect(paidPayment.status).toBe(200);
    expect(paidPayment.body.data).toMatchObject({ status: "paid", paymentId: payment.paymentId });
    expect(paidPayment.body.data.paidAt).toBeTypeOf("string");

    const paidAt = paidPayment.body.data.paidAt as string;
    const paidOrder = await api.get(`/api/orders/${order.id}`).set(auth(buyer.token));
    expect(paidOrder.body.data).toMatchObject({ status: "paid", paidAt });

    const paidAgain = await api
      .get(`/api/payments/${payment.paymentId}`)
      .set(auth(buyer.token));
    expect(paidAgain.body.data.paidAt).toBe(paidAt);

    const repay = await api
      .post("/api/payments")
      .set(auth(buyer.token))
      .send({ orderId: order.id, method: "alipay" });
    expect(repay.status).toBe(409);
    expect(repay.body.code).toBe(ErrorCode.ORDER_ALREADY_PAID);

    const cancelPaid = await api.post(`/api/orders/${order.id}/cancel`).set(auth(buyer.token));
    expect(cancelPaid.status).toBe(409);
    expect(cancelPaid.body.code).toBe(ErrorCode.INVALID_STATUS);
  });

  it("supports idempotent mock-success payment confirmation", async () => {
    const buyer = await registerAndLoginBuyer("e2e_mock_pay", "13912340001");
    const orderResponse = await createOrder(buyer.token, { productId: 3, quantity: 1 });
    expect(orderResponse.status).toBe(201);
    const order = orderResponse.body.data as OrderBody;

    const paymentResponse = await api
      .post("/api/payments")
      .set(auth(buyer.token))
      .send({ orderId: order.id, method: "wechat" });
    expect(paymentResponse.status).toBe(200);
    const payment = paymentResponse.body.data as PaymentBody;

    const first = await api
      .post(`/api/payments/${payment.paymentId}/mock-success`)
      .set(auth(buyer.token));
    expect(first.status).toBe(200);
    expect(first.body.data).toMatchObject({
      paymentId: payment.paymentId,
      orderId: order.id,
      amount: 1999,
      method: "wechat",
      status: "paid",
    });
    expect(first.body.data.paidAt).toBeTypeOf("string");

    const second = await api
      .post(`/api/payments/${payment.paymentId}/mock-success`)
      .set(auth(buyer.token));
    expect(second.status).toBe(200);
    expect(second.body.data.status).toBe("paid");
    expect(second.body.data.paidAt).toBe(first.body.data.paidAt);
    expect(store.payments).toHaveLength(1);

    const orderDetail = await api.get(`/api/orders/${order.id}`).set(auth(buyer.token));
    expect(orderDetail.body.data).toMatchObject({
      status: "paid",
      paidAt: first.body.data.paidAt,
    });
  });
});

describe("seller publishing, shelf status, and order snapshot", () => {
  it("publishes a product, toggles shelf status, and preserves historical order snapshots", async () => {
    const registerResponse = await api.post("/api/sellers/register").send({
      account: "e2e_seller",
      password: "seller123456",
      name: "端到端卖家",
      phone: "13987654321",
      shopName: "端到端小铺",
    });

    expect(registerResponse.status).toBe(201);
    expect(registerResponse.body.data).toMatchObject({
      accountId: 3,
      sellerId: 2,
      account: "e2e_seller",
      name: "端到端卖家",
      phone: "139****4321",
      shopName: "端到端小铺",
      role: "SELLER",
      status: 1,
    });
    expect(JSON.stringify(registerResponse.body)).not.toContain("seller123456");
    expect(JSON.stringify(registerResponse.body)).not.toContain("passwordHash");

    const seller = await login("e2e_seller", "seller123456");
    expect(seller).toMatchObject({
      accountId: 3,
      userId: 2,
      role: "SELLER",
      name: "端到端卖家",
    });

    const sellerDetail = await api.get(`/api/sellers/${seller.userId}`).set(auth(seller.token));
    expect(sellerDetail.status).toBe(200);
    expect(sellerDetail.body.data).toMatchObject({
      id: 2,
      accountId: 3,
      account: "e2e_seller",
      phone: "139****4321",
      shopName: "端到端小铺",
    });
    expect(sellerDetail.body.data).not.toHaveProperty("passwordHash");

    const invalidCategory = await api
      .post("/api/products")
      .set(auth(seller.token))
      .send({
        title: "非法分类商品",
        price: 1000,
        stock: 1,
        category: "其他",
        description: "",
      });
    expect(invalidCategory.status).toBe(400);
    expect(invalidCategory.body.code).toBe(ErrorCode.BAD_REQUEST);

    const invalidPrice = await api
      .post("/api/products")
      .set(auth(seller.token))
      .send({
        title: "小数价格商品",
        price: 19.99,
        stock: 1,
        category: "数码",
        description: "",
      });
    expect(invalidPrice.status).toBe(400);
    expect(invalidPrice.body.message).toBe("价格必须为整数（单位：分）");

    const created = await api
      .post("/api/products")
      .set(auth(seller.token))
      .send({
        title: "E2E 二手显示器",
        price: 12345,
        stock: 2,
        category: "数码",
        description: "端到端测试商品",
      });
    expect(created.status).toBe(201);
    const product = created.body.data as ProductBody;
    expect(product).toMatchObject({
      id: 25,
      title: "E2E 二手显示器",
      price: 12345,
      stock: 2,
      category: "数码",
      status: "on",
      sellerName: "端到端小铺",
      description: "端到端测试商品",
    });
    expect(product).not.toHaveProperty("sellerId");

    const offShelf = await api
      .patch(`/api/products/${product.id}/status`)
      .set(auth(seller.token))
      .send({ status: "off" });
    expect(offShelf.status).toBe(200);
    expect(offShelf.body.data).toEqual({ id: product.id, status: "off" });

    const buyer = await login("buyer", "buyer123");
    const cannotBuyOffShelf = await createOrder(buyer.token, {
      productId: product.id,
      quantity: 1,
    });
    expect(cannotBuyOffShelf.status).toBe(409);
    expect(cannotBuyOffShelf.body.code).toBe(ErrorCode.PRODUCT_OFF_SHELF);

    const onShelf = await api
      .patch(`/api/products/${product.id}/status`)
      .set(auth(seller.token))
      .send({ status: "on" });
    expect(onShelf.status).toBe(200);
    expect(onShelf.body.data).toEqual({ id: product.id, status: "on" });

    const orderResponse = await createOrder(buyer.token, {
      productId: product.id,
      quantity: 1,
    });
    expect(orderResponse.status).toBe(201);
    const order = orderResponse.body.data as OrderBody;
    expect(order).toMatchObject({
      productId: product.id,
      productTitle: "E2E 二手显示器",
      quantity: 1,
      unitPrice: 12345,
      totalAmount: 12345,
      status: "created",
    });

    const productRecord = store.products.find((item) => item.id === product.id);
    expect(productRecord).toBeDefined();
    if (productRecord) {
      productRecord.price = 99999;
      productRecord.title = "商家改价改名后的商品";
    }

    const downAfterSale = await api
      .patch(`/api/products/${product.id}/status`)
      .set(auth(seller.token))
      .send({ status: "off" });
    expect(downAfterSale.status).toBe(200);

    const latestProduct = await api.get(`/api/products/${product.id}`);
    expect(latestProduct.body.data).toMatchObject({
      title: "商家改价改名后的商品",
      price: 99999,
      status: "off",
    });

    const snapshot = await api.get(`/api/orders/${order.id}`).set(auth(buyer.token));
    expect(snapshot.status).toBe(200);
    expect(snapshot.body.data).toMatchObject({
      productId: product.id,
      productTitle: "E2E 二手显示器",
      unitPrice: 12345,
      totalAmount: 12345,
      quantity: 1,
    });
  });
});

describe("disabled accounts and profiles", () => {
  it("blocks login and existing tokens after disabling the account", async () => {
    const buyer = await login("buyer", "buyer123");

    const disabled = await api
      .put("/api/accounts/1/status")
      .set(auth(buyer.token))
      .send({ status: 0 });
    expect(disabled.status).toBe(200);
    expect(disabled.body.data.status).toBe(0);

    const loginAgain = await api
      .post("/api/accounts/login")
      .send({ account: "buyer", password: "buyer123" });
    expect(loginAgain.status).toBe(403);
    expect(loginAgain.body.code).toBe(ErrorCode.ACCOUNT_DISABLED);

    const accountRequest = await api.get("/api/accounts/1").set(auth(buyer.token));
    expect(accountRequest.status).toBe(403);
    expect(accountRequest.body.code).toBe(ErrorCode.ACCOUNT_DISABLED);

    const orderRequest = await createOrder(buyer.token, { productId: 1, quantity: 1 });
    expect(orderRequest.status).toBe(403);
    expect(orderRequest.body.code).toBe(ErrorCode.ACCOUNT_DISABLED);
    expect(store.products.find((item) => item.id === 1)?.stock).toBe(12);
  });

  it("blocks disabled buyer profiles from logging in and ordering", async () => {
    const buyer = await login("buyer", "buyer123");

    const disabled = await api
      .put("/api/buyers/1/status")
      .set(auth(buyer.token))
      .send({ status: 0 });
    expect(disabled.status).toBe(200);
    expect(disabled.body.data.status).toBe(0);

    const loginAgain = await api
      .post("/api/accounts/login")
      .send({ account: "buyer", password: "buyer123" });
    expect(loginAgain.status).toBe(403);
    expect(loginAgain.body.code).toBe(ErrorCode.BUYER_DISABLED);

    const orderRequest = await createOrder(buyer.token, { productId: 1, quantity: 1 });
    expect(orderRequest.status).toBe(403);
    expect(orderRequest.body.code).toBe(ErrorCode.BUYER_DISABLED);
    expect(store.products.find((item) => item.id === 1)?.stock).toBe(12);
  });

  it("blocks disabled seller profiles from logging in and publishing", async () => {
    const seller = await login("seller", "seller123");

    const disabled = await api
      .put("/api/sellers/1/status")
      .set(auth(seller.token))
      .send({ status: 0 });
    expect(disabled.status).toBe(200);
    expect(disabled.body.data.status).toBe(0);

    const loginAgain = await api
      .post("/api/accounts/login")
      .send({ account: "seller", password: "seller123" });
    expect(loginAgain.status).toBe(403);
    expect(loginAgain.body.code).toBe(ErrorCode.SELLER_DISABLED);

    const createProduct = await api
      .post("/api/products")
      .set(auth(seller.token))
      .send({
        title: "禁用卖家商品",
        price: 100,
        stock: 1,
        category: "数码",
        description: "",
      });
    expect(createProduct.status).toBe(403);
    expect(createProduct.body.code).toBe(ErrorCode.SELLER_DISABLED);

    const statusChange = await api
      .patch("/api/products/1/status")
      .set(auth(seller.token))
      .send({ status: "off" });
    expect(statusChange.status).toBe(403);
    expect(statusChange.body.code).toBe(ErrorCode.SELLER_DISABLED);
  });
});

describe("auth, role, stock, and state-machine guards", () => {
  it("rejects unauthenticated requests to protected endpoints", async () => {
    const endpoints: Array<[string, string, Record<string, unknown> | undefined]> = [
      ["get", "/api/orders", undefined],
      ["post", "/api/orders", { productId: 1, quantity: 1 }],
      ["get", "/api/orders/1", undefined],
      ["post", "/api/orders/2/cancel", undefined],
      ["post", "/api/payments", { orderId: 2, method: "alipay" }],
      ["get", "/api/payments/PAY0000000001", undefined],
      ["post", "/api/payments/PAY0000000001/mock-success", undefined],
      ["post", "/api/products", { title: "x", price: 1, stock: 1, category: "数码" }],
      ["patch", "/api/products/1/status", { status: "off" }],
      ["get", "/api/accounts/1", undefined],
    ];

    for (const [method, path, body] of endpoints) {
      const response =
        method === "get"
          ? await api.get(path)
          : method === "post"
            ? await api.post(path).send(body)
            : await api.patch(path).send(body);

      expect(response.status).toBe(401);
      expect(response.body).toMatchObject({ code: ErrorCode.UNAUTHORIZED, data: null });
    }
  });

  it("rejects wrong roles with 403 and no side effects", async () => {
    const buyer = await login("buyer", "buyer123");
    const seller = await login("seller", "seller123");

    const sellerOrder = await createOrder(seller.token, { productId: 1, quantity: 1 });
    expect(sellerOrder.status).toBe(403);
    expect(sellerOrder.body.message).toBe("仅买家可操作");
    expect(store.products.find((item) => item.id === 1)?.stock).toBe(12);

    const sellerOrders = await api.get("/api/orders").set(auth(seller.token));
    expect(sellerOrders.status).toBe(403);

    const buyerProduct = await api
      .post("/api/products")
      .set(auth(buyer.token))
      .send({ title: "买家发布", price: 100, stock: 1, category: "数码", description: "" });
    expect(buyerProduct.status).toBe(403);
    expect(buyerProduct.body.message).toBe("无权限，仅卖家可操作");

    const buyerStatus = await api
      .patch("/api/products/1/status")
      .set(auth(buyer.token))
      .send({ status: "off" });
    expect(buyerStatus.status).toBe(403);
    expect(store.products.find((item) => item.id === 1)?.status).toBe("on");

    const buyerPayment = await api
      .post("/api/payments")
      .set(auth(buyer.token))
      .send({ orderId: 1, method: "alipay" });
    expect(buyerPayment.status).toBe(409);
    expect(buyerPayment.body.code).toBe(ErrorCode.ORDER_ALREADY_PAID);
  });

  it("rejects insufficient stock, off-shelf, and missing products without side effects", async () => {
    const buyer = await login("buyer", "buyer123");

    const notEnough = await createOrder(buyer.token, { productId: 7, quantity: 2 });
    expect(notEnough.status).toBe(409);
    expect(notEnough.body.code).toBe(ErrorCode.STOCK_NOT_ENOUGH);
    expect(store.products.find((item) => item.id === 7)?.stock).toBe(1);

    const zeroStock = await createOrder(buyer.token, { productId: 4, quantity: 1 });
    expect(zeroStock.status).toBe(409);
    expect(zeroStock.body.code).toBe(ErrorCode.STOCK_NOT_ENOUGH);

    const offShelf = await createOrder(buyer.token, { productId: 5, quantity: 1 });
    expect(offShelf.status).toBe(409);
    expect(offShelf.body.code).toBe(ErrorCode.PRODUCT_OFF_SHELF);

    const missing = await createOrder(buyer.token, { productId: 9999, quantity: 1 });
    expect(missing.status).toBe(404);
    expect(missing.body.code).toBe(ErrorCode.PRODUCT_NOT_FOUND);

    expect(store.orders).toHaveLength(2);
  });

  it("rejects invalid inputs, payment methods, malformed JSON, and illegal transitions", async () => {
    const buyer = await login("buyer", "buyer123");

    const badQuantity = await createOrder(buyer.token, { productId: 1, quantity: 0 });
    expect(badQuantity.status).toBe(400);
    expect(badQuantity.body.code).toBe(ErrorCode.BAD_REQUEST);

    const malformed = await api
      .post("/api/orders")
      .set(auth(buyer.token))
      .set("Content-Type", "application/json")
      .send('{"productId":');
    expect(malformed.status).toBe(400);
    expect(malformed.body).toMatchObject({
      code: ErrorCode.BAD_REQUEST,
      message: "请求体必须是合法 JSON",
      data: null,
    });

    const orderResponse = await createOrder(buyer.token, { productId: 1, quantity: 1 });
    expect(orderResponse.status).toBe(201);
    const firstOrder = orderResponse.body.data as OrderBody;

    const badMethod = await api
      .post("/api/payments")
      .set(auth(buyer.token))
      .send({ orderId: firstOrder.id, method: "paypal" });
    expect(badMethod.status).toBe(400);
    expect(badMethod.body).toMatchObject({
      code: ErrorCode.INVALID_PAYMENT_METHOD,
      message: "支付方式只能是 alipay 或 wechat",
    });

    const cancelled = await api
      .post(`/api/orders/${firstOrder.id}/cancel`)
      .set(auth(buyer.token));
    expect(cancelled.status).toBe(200);
    expect(cancelled.body.data.status).toBe("cancelled");
    expect(store.products.find((item) => item.id === 1)?.stock).toBe(12);

    const cancelAgain = await api
      .post(`/api/orders/${firstOrder.id}/cancel`)
      .set(auth(buyer.token));
    expect(cancelAgain.status).toBe(409);
    expect(cancelAgain.body.code).toBe(ErrorCode.INVALID_STATUS);

    const payCancelled = await api
      .post("/api/payments")
      .set(auth(buyer.token))
      .send({ orderId: firstOrder.id, method: "alipay" });
    expect(payCancelled.status).toBe(409);
    expect(payCancelled.body.code).toBe(ErrorCode.INVALID_STATUS);

    const secondResponse = await createOrder(buyer.token, { productId: 1, quantity: 1 });
    expect(secondResponse.status).toBe(201);
    const secondOrder = secondResponse.body.data as OrderBody;
    const paymentResponse = await api
      .post("/api/payments")
      .set(auth(buyer.token))
      .send({ orderId: secondOrder.id, method: "alipay" });
    expect(paymentResponse.status).toBe(200);
    const paymentId = (paymentResponse.body.data as PaymentBody).paymentId;

    const paid = await api
      .post(`/api/payments/${paymentId}/mock-success`)
      .set(auth(buyer.token));
    expect(paid.status).toBe(200);

    const cancelPaid = await api
      .post(`/api/orders/${secondOrder.id}/cancel`)
      .set(auth(buyer.token));
    expect(cancelPaid.status).toBe(409);
    expect(cancelPaid.body.code).toBe(ErrorCode.INVALID_STATUS);

    const thirdResponse = await createOrder(buyer.token, { productId: 1, quantity: 1 });
    expect(thirdResponse.status).toBe(201);
    const thirdOrder = thirdResponse.body.data as OrderBody;
    const failedPayment = await api
      .post("/api/payments")
      .set(auth(buyer.token))
      .send({ orderId: thirdOrder.id, method: "alipay" });
    expect(failedPayment.status).toBe(200);
    const failedPaymentId = (failedPayment.body.data as PaymentBody).paymentId;
    const paymentRecord = store.payments.find((item) => item.paymentId === failedPaymentId);
    expect(paymentRecord).toBeDefined();
    if (paymentRecord) {
      paymentRecord.status = "failed";
    }

    const failedToPaid = await api
      .post(`/api/payments/${failedPaymentId}/mock-success`)
      .set(auth(buyer.token));
    expect(failedToPaid.status).toBe(409);
    expect(failedToPaid.body).toMatchObject({
      code: ErrorCode.INVALID_STATUS,
      message: "失败支付单不可转为成功",
    });
  });
});

describe("concurrency protection", () => {
  it("allows exactly one of 10 concurrent buyers to buy the last item", async () => {
    const buyerCount = 10;
    const buyers: LoginBody[] = [];

    for (let index = 0; index < buyerCount; index += 1) {
      const suffix = String(index).padStart(4, "0");
      buyers.push(await registerAndLoginBuyer(`race_buyer_${index}`, `1390000${suffix}`));
    }

    const responses = await Promise.all(
      buyers.map((buyer) => createOrder(buyer.token, { productId: 7, quantity: 1 })),
    );

    const successes = responses.filter((response) => response.status === 201);
    const conflicts = responses.filter((response) => response.status === 409);

    expect(successes).toHaveLength(1);
    expect(conflicts).toHaveLength(9);
    for (const response of conflicts) {
      expect(response.body.code).toBe(ErrorCode.STOCK_NOT_ENOUGH);
    }

    expect(store.products.find((item) => item.id === 7)?.stock).toBe(0);
    expect(store.orders).toHaveLength(3);

    const winnerOrder = successes[0]?.body.data as OrderBody | undefined;
    expect(winnerOrder).toMatchObject({
      productId: 7,
      quantity: 1,
      unitPrice: 25900,
      totalAmount: 25900,
    });

    const orderLists = await Promise.all(
      buyers.map((buyer) => api.get("/api/orders").set(auth(buyer.token))),
    );
    const totals = orderLists.map((response) => response.body.data.total as number);
    expect(totals.filter((total) => total === 1)).toHaveLength(1);
    expect(totals.filter((total) => total === 0)).toHaveLength(9);
  });
});

describe("data reset endpoint", () => {
  it("restores seed data through POST /api/_reset", async () => {
    const buyer = await registerAndLoginBuyer("reset_buyer", "13912340002");
    const orderResponse = await createOrder(buyer.token, { productId: 1, quantity: 1 });
    expect(orderResponse.status).toBe(201);
    const order = orderResponse.body.data as OrderBody;
    const paymentResponse = await api
      .post("/api/payments")
      .set(auth(buyer.token))
      .send({ orderId: order.id, method: "alipay" });
    expect(paymentResponse.status).toBe(200);

    expect(store.accounts).toHaveLength(3);
    expect(store.orders).toHaveLength(3);
    expect(store.payments).toHaveLength(1);
    expect(store.products.find((item) => item.id === 1)?.stock).toBe(11);

    const reset = await api.post("/api/_reset");
    expect(reset.status).toBe(200);
    expect(reset.body).toEqual({
      code: 0,
      message: "ok",
      data: { products: 24, orders: 2, payments: 0 },
    });

    expect(store.accounts).toHaveLength(2);
    expect(store.buyers).toHaveLength(1);
    expect(store.sellers).toHaveLength(1);
    expect(store.products).toHaveLength(24);
    expect(store.orders).toHaveLength(2);
    expect(store.payments).toHaveLength(0);
    expect(store.products.find((item) => item.id === 1)?.stock).toBe(12);

    const loginAfterReset = await api
      .post("/api/accounts/login")
      .send({ account: "buyer", password: "buyer123" });
    expect(loginAfterReset.status).toBe(200);

    const removedAccount = await api.post("/api/accounts/login").send({
      account: "reset_buyer",
      password: "buyer123456",
    });
    expect(removedAccount.status).toBe(401);
  });

  it("rejects reset in production without changing data", async () => {
    const previousNodeEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = "production";

    try {
      await registerBuyer("prod_buyer", "13912340003");
      expect(store.accounts).toHaveLength(3);

      const reset = await api.post("/api/_reset");
      expect(reset.status).toBe(403);
      expect(reset.body).toMatchObject({
        code: ErrorCode.FORBIDDEN,
        data: null,
      });
      expect(store.accounts).toHaveLength(3);
    } finally {
      if (previousNodeEnv === undefined) {
        delete process.env.NODE_ENV;
      } else {
        process.env.NODE_ENV = previousNodeEnv;
      }
    }
  });
});
