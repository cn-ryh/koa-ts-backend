import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { productService } from "../src/services/product.service.js";
import { resetStore, store } from "../src/store/store.js";
import { PRODUCT_CATEGORIES } from "../src/store/types.js";
import { AppError } from "../src/utils/app-error.js";
import { ErrorCode } from "../src/utils/error-codes.js";

const app = createApp();
const api = request(app.callback());

async function login(account: string, password: string): Promise<string> {
  const response = await api.post("/api/accounts/login").send({ account, password });

  expect(response.status).toBe(200);
  expect(response.body.code).toBe(0);

  return response.body.data.token as string;
}

async function sellerToken(): Promise<string> {
  return login("seller", "seller123");
}

async function buyerToken(): Promise<string> {
  return login("buyer", "buyer123");
}

const validProductBody = {
  title: "测试商品",
  price: 1999,
  stock: 5,
  category: "数码",
  description: "测试描述",
};

beforeEach(() => {
  resetStore();
});

describe("public product endpoints", () => {
  it("returns product categories", async () => {
    const response = await api.get("/api/categories");

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      code: 0,
      message: "ok",
      data: [...PRODUCT_CATEGORIES],
    });
  });

  it("lists products with default pagination and original order", async () => {
    const response = await api.get("/api/products");

    expect(response.status).toBe(200);
    expect(response.body.code).toBe(0);
    expect(response.body.data.total).toBe(24);
    expect(response.body.data.page).toBe(1);
    expect(response.body.data.pageSize).toBe(50);
    expect(response.body.data.items).toHaveLength(24);
    expect(response.body.data.items[0]).toEqual({
      id: 1,
      title: "降噪蓝牙耳机 Pro",
      price: 19900,
      stock: 12,
      category: "数码",
      status: "on",
      sellerName: "校园数码铺",
      description: "主动降噪，续航 30 小时，适合图书馆使用。",
    });
    expect(response.body.data.items[0]).not.toHaveProperty("sellerId");
    expect(response.body.data.items.map((item: { id: number }) => item.id)).toEqual(
      store.products.map((item) => item.id),
    );
  });

  it("filters by status, category, keyword, and paginates", async () => {
    const offResponse = await api.get("/api/products").query({ status: "off" });

    expect(offResponse.status).toBe(200);
    expect(offResponse.body.data.total).toBe(3);
    expect(offResponse.body.data.items.map((item: { id: number }) => item.id)).toEqual([
      5, 8, 18,
    ]);

    const categoryResponse = await api.get("/api/products").query({ category: "图书" });

    expect(categoryResponse.status).toBe(200);
    expect(categoryResponse.body.data.total).toBe(6);
    expect(
      categoryResponse.body.data.items.every(
        (item: { category: string }) => item.category === "图书",
      ),
    ).toBe(true);

    const keywordResponse = await api.get("/api/products").query({ keyword: "考研" });

    expect(keywordResponse.status).toBe(200);
    expect(keywordResponse.body.data.total).toBe(2);
    expect(keywordResponse.body.data.items.map((item: { id: number }) => item.id)).toEqual([
      2, 12,
    ]);

    const caseInsensitiveResponse = await api.get("/api/products").query({ keyword: "PRO" });

    expect(caseInsensitiveResponse.status).toBe(200);
    expect(caseInsensitiveResponse.body.data.items.map((item: { id: number }) => item.id)).toEqual(
      [1],
    );

    const combinedResponse = await api
      .get("/api/products")
      .query({ category: "图书", status: "on", keyword: "教材" });

    expect(combinedResponse.status).toBe(200);
    expect(combinedResponse.body.data.total).toBe(1);
    expect(combinedResponse.body.data.items[0].id).toBe(24);

    const pageResponse = await api.get("/api/products").query({ page: "2", pageSize: "8" });

    expect(pageResponse.status).toBe(200);
    expect(pageResponse.body.data).toMatchObject({ total: 24, page: 2, pageSize: 8 });
    expect(pageResponse.body.data.items).toHaveLength(8);
    expect(pageResponse.body.data.items[0].id).toBe(9);
  });

  it("tolerates invalid pagination and empty filters", async () => {
    const invalidResponse = await api
      .get("/api/products")
      .query({ page: "abc", pageSize: "0", status: "", category: "" });

    expect(invalidResponse.status).toBe(200);
    expect(invalidResponse.body.data).toMatchObject({ total: 24, page: 1, pageSize: 50 });

    const negativeResponse = await api.get("/api/products").query({ page: "-2", pageSize: "-5" });

    expect(negativeResponse.status).toBe(200);
    expect(negativeResponse.body.data).toMatchObject({ page: 1, pageSize: 50 });

    const maxResponse = await api.get("/api/products").query({ pageSize: "100" });

    expect(maxResponse.status).toBe(200);
    expect(maxResponse.body.data.pageSize).toBe(50);
    expect(maxResponse.body.data.items).toHaveLength(24);
  });

  it("returns a product detail and 404 for a missing product", async () => {
    const response = await api.get("/api/products/1");

    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({
      id: 1,
      title: "降噪蓝牙耳机 Pro",
      category: "数码",
      status: "on",
    });

    const missingResponse = await api.get("/api/products/99999");

    expect(missingResponse.status).toBe(404);
    expect(missingResponse.body).toMatchObject({
      code: ErrorCode.PRODUCT_NOT_FOUND,
      message: "商品不存在",
      data: null,
    });
  });

  it("rejects an invalid product id with 400", async () => {
    const response = await api.get("/api/products/not-a-number");

    expect(response.status).toBe(400);
    expect(response.body.code).toBe(ErrorCode.BAD_REQUEST);
    expect(response.body.message).toBe("商品 ID 不合法");
  });
});

describe("create product endpoint", () => {
  it("rejects unauthenticated requests with 401", async () => {
    const response = await api.post("/api/products").send(validProductBody);

    expect(response.status).toBe(401);
    expect(response.body.code).toBe(ErrorCode.UNAUTHORIZED);
  });

  it("rejects buyer role with 403", async () => {
    const token = await buyerToken();
    const response = await api
      .post("/api/products")
      .set("Authorization", `Bearer ${token}`)
      .send(validProductBody);

    expect(response.status).toBe(403);
    expect(response.body.code).toBe(ErrorCode.FORBIDDEN);
    expect(response.body.message).toBe("无权限，仅卖家可操作");
  });

  it("creates a product as seller with 201", async () => {
    const token = await sellerToken();
    const response = await api
      .post("/api/products")
      .set("Authorization", `Bearer ${token}`)
      .send({
        title: "  二手台灯  ",
        price: "3990",
        stock: 3,
        category: "数码",
      });

    expect(response.status).toBe(201);
    expect(response.body.code).toBe(0);
    expect(response.body.data).toMatchObject({
      id: 25,
      title: "二手台灯",
      price: 3990,
      stock: 3,
      category: "数码",
      status: "on",
      sellerName: "校园数码铺",
      description: "",
    });
    expect(store.products[store.products.length - 1]).toMatchObject({
      id: 25,
      sellerId: 1,
      status: "on",
    });

    const detail = await api.get("/api/products/25");

    expect(detail.status).toBe(200);
    expect(detail.body.data.title).toBe("二手台灯");
  });

  it.each([
    ["decimal price", { ...validProductBody, price: 19.99 }, "价格必须为整数（单位：分）"],
    ["decimal string price", { ...validProductBody, price: "19.99" }, "价格必须为整数（单位：分）"],
    ["negative price", { ...validProductBody, price: -100 }, "价格必须大于 0"],
    ["zero price", { ...validProductBody, price: 0 }, "价格必须大于 0"],
    ["non-numeric price", { ...validProductBody, price: "abc" }, "价格必须为大于 0 的整数（单位：分）"],
    ["negative stock", { ...validProductBody, stock: -1 }, "库存不能小于 0"],
    ["too large stock", { ...validProductBody, stock: 1000 }, "库存不能超过 999"],
    ["decimal stock", { ...validProductBody, stock: 1.5 }, "库存必须为整数"],
    ["invalid category", { ...validProductBody, category: "其他" }, "请选择合法分类"],
    ["empty title", { ...validProductBody, title: "   " }, "请输入商品标题"],
    ["too long title", { ...validProductBody, title: "a".repeat(51) }, "标题不能超过 50 个字符"],
    [
      "too long description",
      { ...validProductBody, description: "d".repeat(201) },
      "描述不能超过 200 个字符",
    ],
  ])("rejects invalid input: %s", async (_name, body, expectedMessage) => {
    const token = await sellerToken();
    const response = await api
      .post("/api/products")
      .set("Authorization", `Bearer ${token}`)
      .send(body);

    expect(response.status).toBe(400);
    expect(response.body.code).toBe(ErrorCode.BAD_REQUEST);
    expect(response.body.message).toBe(expectedMessage);
  });
});

describe("update product status endpoint", () => {
  it("updates status as seller", async () => {
    const token = await sellerToken();
    const response = await api
      .patch("/api/products/1/status")
      .set("Authorization", `Bearer ${token}`)
      .send({ status: "off" });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      code: 0,
      message: "ok",
      data: { id: 1, status: "off" },
    });

    const detail = await api.get("/api/products/1");
    expect(detail.body.data.status).toBe("off");

    const onResponse = await api
      .patch("/api/products/1/status")
      .set("Authorization", `Bearer ${token}`)
      .send({ status: "on" });

    expect(onResponse.status).toBe(200);
    expect(onResponse.body.data).toEqual({ id: 1, status: "on" });
  });

  it("requires auth and seller role", async () => {
    const unauthResponse = await api.patch("/api/products/1/status").send({ status: "off" });

    expect(unauthResponse.status).toBe(401);

    const token = await buyerToken();
    const buyerResponse = await api
      .patch("/api/products/1/status")
      .set("Authorization", `Bearer ${token}`)
      .send({ status: "off" });

    expect(buyerResponse.status).toBe(403);
    expect(buyerResponse.body.message).toBe("无权限，仅卖家可操作");
  });

  it("rejects invalid status and missing or invalid product ids", async () => {
    const token = await sellerToken();

    const invalidStatus = await api
      .patch("/api/products/1/status")
      .set("Authorization", `Bearer ${token}`)
      .send({ status: "removed" });

    expect(invalidStatus.status).toBe(400);
    expect(invalidStatus.body.code).toBe(ErrorCode.BAD_REQUEST);
    expect(invalidStatus.body.message).toBe("商品状态不合法，仅支持 on 或 off");

    const missingProduct = await api
      .patch("/api/products/99999/status")
      .set("Authorization", `Bearer ${token}`)
      .send({ status: "off" });

    expect(missingProduct.status).toBe(404);
    expect(missingProduct.body.code).toBe(ErrorCode.PRODUCT_NOT_FOUND);
    expect(missingProduct.body.message).toBe("商品不存在");

    const invalidId = await api
      .patch("/api/products/not-a-number/status")
      .set("Authorization", `Bearer ${token}`)
      .send({ status: "off" });

    expect(invalidId.status).toBe(400);
    expect(invalidId.body.code).toBe(ErrorCode.BAD_REQUEST);
  });

  it("forbids a seller from updating another seller's product", async () => {
    const registerResponse = await api.post("/api/sellers/register").send({
      account: "seller2",
      password: "seller234",
      name: "第二位卖家",
      phone: "13800000003",
      shopName: "二手书摊",
    });

    expect(registerResponse.status).toBe(201);

    const token = await login("seller2", "seller234");
    const response = await api
      .patch("/api/products/1/status")
      .set("Authorization", `Bearer ${token}`)
      .send({ status: "off" });

    expect(response.status).toBe(403);
    expect(response.body.code).toBe(ErrorCode.FORBIDDEN);
    expect(response.body.message).toBe("无权限操作该商品");
  });
});

describe("product service stock operations", () => {
  it("prevents overselling with concurrent deductStock calls", async () => {
    const attempts = Array.from({ length: 10 }, () =>
      Promise.resolve().then(() => productService.deductStock(7, 1)),
    );
    const results = await Promise.allSettled(attempts);
    const fulfilled = results.filter((result) => result.status === "fulfilled");
    const rejected = results.filter((result) => result.status === "rejected");

    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(9);

    for (const result of rejected) {
      if (result.status === "rejected") {
        expect(result.reason).toBeInstanceOf(AppError);
        expect((result.reason as AppError).code).toBe(ErrorCode.STOCK_NOT_ENOUGH);
        expect((result.reason as AppError).status).toBe(409);
        expect((result.reason as AppError).message).toBe("库存不足");
      }
    }

    expect(productService.getById(7).stock).toBe(0);
  });

  it("rejects invalid quantity, off-shelf products, and missing products", async () => {
    expect(() => productService.deductStock(1, 0)).toThrowError(
      expect.objectContaining({ status: 400, code: ErrorCode.BAD_REQUEST }),
    );
    expect(() => productService.deductStock(1, 1.5)).toThrowError(
      expect.objectContaining({ status: 400, code: ErrorCode.BAD_REQUEST }),
    );
    expect(() => productService.deductStock(5, 1)).toThrowError(
      expect.objectContaining({
        status: 409,
        code: ErrorCode.PRODUCT_OFF_SHELF,
        message: "商品已下架",
      }),
    );
    expect(() => productService.deductStock(99999, 1)).toThrowError(
      expect.objectContaining({
        status: 404,
        code: ErrorCode.PRODUCT_NOT_FOUND,
        message: "商品不存在",
      }),
    );
  });

  it("deducts and restores stock with updated timestamps", () => {
    const before = productService.getById(2);
    const originalStock = before.stock;

    const updated = productService.deductStock(2, 3);

    expect(updated.stock).toBe(originalStock - 3);
    expect(updated.updatedAt).not.toBe("2026-11-15T00:00:00.000Z");

    productService.restoreStock(2, 3);
    expect(productService.getById(2).stock).toBe(originalStock);

    expect(() => productService.restoreStock(99999, 1)).not.toThrow();
  });
});
