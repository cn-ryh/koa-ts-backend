import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { resetStore, store } from "../src/store/store.js";
import { ErrorCode } from "../src/utils/error-codes.js";
import {
  hashPassword,
  issueToken,
  maskPhone,
  verifyPassword,
  verifyToken,
} from "../src/utils/security.js";

const app = createApp();
const api = request(app.callback());

interface LoginBody {
  token: string;
  accountId: number;
  userId: number;
  role: "BUYER" | "SELLER";
  name: string;
}

async function loginAs(account: string, password: string): Promise<LoginBody> {
  const response = await api.post("/api/accounts/login").send({ account, password });

  expect(response.status).toBe(200);
  expect(response.body.code).toBe(0);

  return response.body.data as LoginBody;
}

function auth(token: string): { Authorization: string } {
  return { Authorization: `Bearer ${token}` };
}

const validBuyerInput = {
  account: "new_buyer",
  password: "buyer123456",
  name: "新买家",
  phone: "13900001234",
};

const validSellerInput = {
  account: "new_seller",
  password: "seller123456",
  name: "新卖家",
  phone: "13900005678",
  shopName: "校园书店",
};

beforeEach(() => {
  resetStore();
});

describe("security utilities", () => {
  it("hashes and verifies passwords with scrypt", () => {
    const hash = hashPassword("secret123");

    expect(hash.startsWith("scrypt$")).toBe(true);
    expect(hash).not.toContain("secret123");
    expect(verifyPassword("secret123", hash)).toBe(true);
    expect(verifyPassword("wrong-password", hash)).toBe(false);
    expect(verifyPassword("secret123", "not-a-valid-hash")).toBe(false);
  });

  it("issues and verifies HS256 tokens", () => {
    const token = issueToken({ accountId: 1, userId: 1, role: "BUYER", name: "演示买家" }, 60);
    const claims = verifyToken(token);

    expect(claims).toMatchObject({
      accountId: 1,
      userId: 1,
      role: "BUYER",
      name: "演示买家",
    });
    expect(claims?.exp).toBeGreaterThan(Math.floor(Date.now() / 1000));

    const parts = token.split(".");
    expect(parts).toHaveLength(3);
    const tampered = `${parts[0]}.${parts[1]}.invalid-signature`;
    expect(verifyToken(tampered)).toBeNull();
    expect(verifyToken("not-a-token")).toBeNull();
  });

  it("rejects expired tokens", () => {
    const token = issueToken({ accountId: 1, userId: 1, role: "BUYER", name: "演示买家" }, -10);

    expect(verifyToken(token)).toBeNull();
  });

  it("masks phone numbers robustly", () => {
    expect(maskPhone("13800000001")).toBe("138****0001");
    expect(maskPhone("123456")).toBe("12****56");
    expect(maskPhone("1234")).toBe("****");
    expect(maskPhone("")).toBe("");
  });
});

describe("seed data", () => {
  it("seeds demo accounts, 24 products and 2 orders", () => {
    expect(store.accounts).toHaveLength(2);
    expect(store.buyers).toHaveLength(1);
    expect(store.sellers).toHaveLength(1);
    expect(store.products).toHaveLength(24);
    expect(store.orders).toHaveLength(2);
    expect(store.payments).toHaveLength(0);

    expect(store.accounts[0]).toMatchObject({
      id: 1,
      account: "buyer",
      role: "BUYER",
      status: 1,
    });
    expect(store.accounts[0]?.passwordHash).not.toBe("buyer123");
    expect(store.accounts[1]).toMatchObject({
      id: 2,
      account: "seller",
      role: "SELLER",
      status: 1,
    });
    expect(store.sellers[0]).toMatchObject({
      id: 1,
      accountId: 2,
      shopName: "校园数码铺",
    });
    expect(store.products[0]).toMatchObject({ id: 1, sellerId: 1 });
    expect(store.products[23]).toMatchObject({ id: 24, sellerId: 1 });
    expect(store.orders[0]).toMatchObject({ id: 1, buyerId: 1, buyerAccountId: 1 });
  });
});

describe("login", () => {
  it("logs in the demo buyer and seller", async () => {
    const buyer = await loginAs("buyer", "buyer123");
    expect(buyer).toMatchObject({
      accountId: 1,
      userId: 1,
      role: "BUYER",
      name: "演示买家",
    });
    expect(buyer.token).toBeTypeOf("string");

    const seller = await loginAs("seller", "seller123");
    expect(seller).toMatchObject({
      accountId: 2,
      userId: 1,
      role: "SELLER",
      name: "演示卖家",
    });
  });

  it("rejects wrong password and unknown account with 401", async () => {
    const wrongPassword = await api
      .post("/api/accounts/login")
      .send({ account: "buyer", password: "wrong" });
    expect(wrongPassword.status).toBe(401);
    expect(wrongPassword.body.code).toBe(ErrorCode.UNAUTHORIZED);

    const unknown = await api
      .post("/api/accounts/login")
      .send({ account: "ghost", password: "buyer123" });
    expect(unknown.status).toBe(401);
    expect(unknown.body.code).toBe(ErrorCode.UNAUTHORIZED);
  });

  it("rejects disabled accounts with 403 and disabled profiles with specific code", async () => {
    const buyer = await loginAs("buyer", "buyer123");
    const disableAccount = await api
      .put("/api/accounts/1/status")
      .set(auth(buyer.token))
      .send({ status: 0 });
    expect(disableAccount.status).toBe(200);

    const loginDisabledAccount = await api
      .post("/api/accounts/login")
      .send({ account: "buyer", password: "buyer123" });
    expect(loginDisabledAccount.status).toBe(403);
    expect(loginDisabledAccount.body.code).toBe(ErrorCode.ACCOUNT_DISABLED);

    resetStore();
    const seller = await loginAs("seller", "seller123");
    const disableSeller = await api
      .put("/api/sellers/1/status")
      .set(auth(seller.token))
      .send({ status: 0 });
    expect(disableSeller.status).toBe(200);

    const loginDisabledSeller = await api
      .post("/api/accounts/login")
      .send({ account: "seller", password: "seller123" });
    expect(loginDisabledSeller.status).toBe(403);
    expect(loginDisabledSeller.body.code).toBe(ErrorCode.SELLER_DISABLED);
  });
});

describe("registration", () => {
  it("registers a buyer and never exposes the password hash", async () => {
    const response = await api.post("/api/buyers/register").send(validBuyerInput);

    expect(response.status).toBe(201);
    expect(response.body).toEqual({
      code: 0,
      message: "ok",
      data: {
        accountId: 3,
        buyerId: 2,
        account: "new_buyer",
        name: "新买家",
        phone: "139****1234",
        role: "BUYER",
        status: 1,
      },
    });
    expect(JSON.stringify(response.body)).not.toContain("buyer123456");
    expect(store.accounts).toHaveLength(3);
    expect(store.buyers).toHaveLength(2);
    expect(store.accounts[2]?.passwordHash).not.toBe(validBuyerInput.password);
    expect(verifyPassword(validBuyerInput.password, store.accounts[2]?.passwordHash ?? "")).toBe(
      true,
    );

    const loggedIn = await loginAs("new_buyer", "buyer123456");
    expect(loggedIn).toMatchObject({
      accountId: 3,
      userId: 2,
      role: "BUYER",
      name: "新买家",
    });
  });

  it("registers a seller atomically with shopName", async () => {
    const response = await api.post("/api/sellers/register").send(validSellerInput);

    expect(response.status).toBe(201);
    expect(response.body.data).toEqual({
      accountId: 3,
      sellerId: 2,
      account: "new_seller",
      name: "新卖家",
      phone: "139****5678",
      shopName: "校园书店",
      role: "SELLER",
      status: 1,
    });
    expect(store.accounts).toHaveLength(3);
    expect(store.sellers).toHaveLength(2);
    expect(store.accounts[2]?.role).toBe("SELLER");

    const loggedIn = await loginAs("new_seller", "seller123456");
    expect(loggedIn).toMatchObject({
      accountId: 3,
      userId: 2,
      role: "SELLER",
      name: "新卖家",
    });
  });

  it("rejects duplicate account and phone globally with 409", async () => {
    const duplicateAccount = await api.post("/api/buyers/register").send({
      ...validBuyerInput,
      account: "seller",
    });
    expect(duplicateAccount.status).toBe(409);
    expect(duplicateAccount.body).toMatchObject({
      code: ErrorCode.ACCOUNT_CONFLICT,
      data: null,
    });

    const duplicatePhone = await api.post("/api/sellers/register").send({
      ...validSellerInput,
      phone: "13800000001",
    });
    expect(duplicatePhone.status).toBe(409);
    expect(duplicatePhone.body).toMatchObject({
      code: ErrorCode.PHONE_CONFLICT,
      data: null,
    });

    expect(store.accounts).toHaveLength(2);
    expect(store.buyers).toHaveLength(1);
    expect(store.sellers).toHaveLength(1);
  });

  it("validates registration fields", async () => {
    const badPhone = await api.post("/api/buyers/register").send({
      ...validBuyerInput,
      phone: "abc",
    });
    expect(badPhone.status).toBe(400);
    expect(badPhone.body.code).toBe(ErrorCode.BAD_REQUEST);

    const missingShop = await api.post("/api/sellers/register").send({
      account: "no_shop",
      password: "seller123456",
      name: "无店",
      phone: "13900009999",
    });
    expect(missingShop.status).toBe(400);
    expect(missingShop.body.code).toBe(ErrorCode.BAD_REQUEST);
  });
});

describe("auth enforcement", () => {
  it("returns 401 without token or with invalid token", async () => {
    const noToken = await api.get("/api/accounts/1");
    expect(noToken.status).toBe(401);
    expect(noToken.body).toMatchObject({ code: ErrorCode.UNAUTHORIZED, data: null });

    const badToken = await api
      .get("/api/accounts/1")
      .set("Authorization", "Bearer invalid.token.value");
    expect(badToken.status).toBe(401);
    expect(badToken.body.code).toBe(ErrorCode.UNAUTHORIZED);
  });

  it("returns 403 for disabled account on protected requests", async () => {
    const buyer = await loginAs("buyer", "buyer123");
    await api.put("/api/accounts/1/status").set(auth(buyer.token)).send({ status: 0 });

    const response = await api.get("/api/buyers/1").set(auth(buyer.token));
    expect(response.status).toBe(403);
    expect(response.body.code).toBe(ErrorCode.ACCOUNT_DISABLED);
  });

  it("returns 403 for disabled buyer and seller profiles", async () => {
    const buyer = await loginAs("buyer", "buyer123");
    await api.put("/api/buyers/1/status").set(auth(buyer.token)).send({ status: 0 });
    const buyerResponse = await api.get("/api/buyers/1").set(auth(buyer.token));
    expect(buyerResponse.status).toBe(403);
    expect(buyerResponse.body.code).toBe(ErrorCode.BUYER_DISABLED);

    const seller = await loginAs("seller", "seller123");
    await api.put("/api/sellers/1/status").set(auth(seller.token)).send({ status: 0 });
    const sellerResponse = await api.get("/api/sellers/1").set(auth(seller.token));
    expect(sellerResponse.status).toBe(403);
    expect(sellerResponse.body.code).toBe(ErrorCode.SELLER_DISABLED);
  });
});

describe("account endpoints", () => {
  it("returns masked account detail without password hash", async () => {
    const buyer = await loginAs("buyer", "buyer123");
    const response = await api.get("/api/accounts/1").set(auth(buyer.token));

    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({
      accountId: 1,
      account: "buyer",
      name: "演示买家",
      phone: "138****0001",
      role: "BUYER",
      status: 1,
    });
    expect(response.body.data).not.toHaveProperty("passwordHash");
    expect(response.body.data).not.toHaveProperty("password");
  });

  it("returns 404 for unknown account, buyer and seller", async () => {
    const buyer = await loginAs("buyer", "buyer123");

    const account = await api.get("/api/accounts/999").set(auth(buyer.token));
    expect(account.status).toBe(404);
    expect(account.body.code).toBe(ErrorCode.ACCOUNT_NOT_FOUND);

    const buyerDetail = await api.get("/api/buyers/999").set(auth(buyer.token));
    expect(buyerDetail.status).toBe(404);
    expect(buyerDetail.body.code).toBe(ErrorCode.BUYER_NOT_FOUND);

    const sellerDetail = await api.get("/api/sellers/999").set(auth(buyer.token));
    expect(sellerDetail.status).toBe(404);
    expect(sellerDetail.body.code).toBe(ErrorCode.SELLER_NOT_FOUND);
  });

  it("pages accounts with keyword/status filters and clamps page size", async () => {
    await api.post("/api/sellers/register").send(validSellerInput);
    const buyer = await loginAs("buyer", "buyer123");

    const filtered = await api
      .get("/api/accounts/page")
      .query({ keyword: "seller", status: 1 })
      .set(auth(buyer.token));
    expect(filtered.status).toBe(200);
    expect(filtered.body.data.total).toBe(2);
    expect(filtered.body.data.items.map((item: { account: string }) => item.account)).toEqual([
      "seller",
      "new_seller",
    ]);
    expect(filtered.body.data.items[0].phone).toBe("138****0002");

    const clamped = await api
      .get("/api/accounts/page")
      .query({ page: 1, size: 500, keyword: "no-match" })
      .set(auth(buyer.token));
    expect(clamped.status).toBe(200);
    expect(clamped.body.data).toMatchObject({ total: 0, page: 1, pageSize: 100, items: [] });

    const tolerant = await api
      .get("/api/accounts/page")
      .query({ page: "abc", pageSize: "-2" })
      .set(auth(buyer.token));
    expect(tolerant.body.data).toMatchObject({ page: 1, pageSize: 10 });
  });

  it("creates an account with auth and requires shopName for sellers", async () => {
    const buyer = await loginAs("buyer", "buyer123");

    const noAuth = await api.post("/api/accounts/create").send({
      ...validBuyerInput,
      role: "BUYER",
    });
    expect(noAuth.status).toBe(401);

    const createdSeller = await api
      .post("/api/accounts/create")
      .set(auth(buyer.token))
      .send({
        ...validSellerInput,
        role: "SELLER",
      });
    expect(createdSeller.status).toBe(201);
    expect(createdSeller.body.data).toMatchObject({
      accountId: 3,
      account: "new_seller",
      phone: "139****5678",
      role: "SELLER",
      status: 1,
    });
    expect(store.sellers[1]).toMatchObject({ accountId: 3, shopName: "校园书店" });

    const sellerMissingShop = await api.post("/api/accounts/create").set(auth(buyer.token)).send({
      account: "bad_seller",
      password: "seller123456",
      name: "无店",
      phone: "13900007777",
      role: "SELLER",
    });
    expect(sellerMissingShop.status).toBe(400);
    expect(sellerMissingShop.body.code).toBe(ErrorCode.BAD_REQUEST);

    const duplicate = await api
      .post("/api/accounts/create")
      .set(auth(buyer.token))
      .send({ ...validBuyerInput, account: "seller", role: "BUYER" });
    expect(duplicate.status).toBe(409);
    expect(duplicate.body.code).toBe(ErrorCode.ACCOUNT_CONFLICT);
  });

  it("only allows updating own account status and password", async () => {
    const buyer = await loginAs("buyer", "buyer123");
    const seller = await loginAs("seller", "seller123");

    const forbidden = await api
      .put("/api/accounts/2/status")
      .set(auth(buyer.token))
      .send({ status: 0 });
    expect(forbidden.status).toBe(403);
    expect(forbidden.body.code).toBe(ErrorCode.FORBIDDEN);

    const wrongOldPassword = await api
      .put("/api/accounts/1/password")
      .set(auth(buyer.token))
      .send({ oldPassword: "wrong", newPassword: "newpass123" });
    expect(wrongOldPassword.status).toBe(400);
    expect(wrongOldPassword.body.code).toBe(ErrorCode.BAD_REQUEST);

    const changed = await api
      .put("/api/accounts/1/password")
      .set(auth(buyer.token))
      .send({ oldPassword: "buyer123", newPassword: "newpass123" });
    expect(changed.status).toBe(200);
    expect(changed.body.data).toEqual({ updated: true });

    const oldLogin = await api
      .post("/api/accounts/login")
      .send({ account: "buyer", password: "buyer123" });
    expect(oldLogin.status).toBe(401);

    await loginAs("buyer", "newpass123");

    const sellerForbidden = await api
      .put("/api/accounts/1/password")
      .set(auth(seller.token))
      .send({ oldPassword: "buyer123", newPassword: "another123" });
    expect(sellerForbidden.status).toBe(403);
  });
});

describe("buyer endpoints", () => {
  it("returns buyer detail and pages buyers with masked phone", async () => {
    await api.post("/api/buyers/register").send(validBuyerInput);
    const seller = await loginAs("seller", "seller123");

    const detail = await api.get("/api/buyers/1").set(auth(seller.token));
    expect(detail.status).toBe(200);
    expect(detail.body.data).toMatchObject({
      id: 1,
      accountId: 1,
      account: "buyer",
      name: "演示买家",
      phone: "138****0001",
      status: 1,
      cooperationStatus: 1,
    });

    const page = await api
      .get("/api/buyers/page")
      .query({ keyword: "1390000" })
      .set(auth(seller.token));
    expect(page.status).toBe(200);
    expect(page.body.data.total).toBe(1);
    expect(page.body.data.items[0]).toMatchObject({
      id: 2,
      account: "new_buyer",
      phone: "139****1234",
    });

    const byAccount = await api
      .get("/api/buyers/page")
      .query({ pageSize: 1, page: 2 })
      .set(auth(seller.token));
    expect(byAccount.status).toBe(200);
    expect(byAccount.body.data).toMatchObject({ total: 2, page: 2, pageSize: 1 });
    expect(byAccount.body.data.items).toHaveLength(1);
  });

  it("updates own buyer profile partially and rejects others", async () => {
    const buyer = await loginAs("buyer", "buyer123");
    const seller = await loginAs("seller", "seller123");

    const forbidden = await api.put("/api/buyers/1").set(auth(seller.token)).send({ name: "篡改" });
    expect(forbidden.status).toBe(403);
    expect(forbidden.body.code).toBe(ErrorCode.FORBIDDEN);

    const updated = await api
      .put("/api/buyers/1")
      .set(auth(buyer.token))
      .send({ name: "改名买家", cooperationStatus: 2 });
    expect(updated.status).toBe(200);
    expect(updated.body.data).toMatchObject({
      id: 1,
      name: "改名买家",
      phone: "138****0001",
      cooperationStatus: 2,
    });

    const phoneConflict = await api
      .put("/api/buyers/1")
      .set(auth(buyer.token))
      .send({ phone: "13800000002" });
    expect(phoneConflict.status).toBe(409);
    expect(phoneConflict.body.code).toBe(ErrorCode.PHONE_CONFLICT);

    const updatedPhone = await api
      .put("/api/buyers/1")
      .set(auth(buyer.token))
      .send({ phone: "13911112222" });
    expect(updatedPhone.status).toBe(200);
    expect(updatedPhone.body.data.phone).toBe("139****2222");
    expect(store.accounts[0]?.phone).toBe("13911112222");
  });

  it("updates own buyer status and forbids others", async () => {
    const buyer = await loginAs("buyer", "buyer123");
    const seller = await loginAs("seller", "seller123");

    const forbidden = await api
      .put("/api/buyers/1/status")
      .set(auth(seller.token))
      .send({ status: 0 });
    expect(forbidden.status).toBe(403);

    const updated = await api
      .put("/api/buyers/1/status")
      .set(auth(buyer.token))
      .send({ status: 0 });
    expect(updated.status).toBe(200);
    expect(updated.body.data.status).toBe(0);
  });
});

describe("seller endpoints", () => {
  it("returns seller detail and pages sellers with keyword matching shopName/account", async () => {
    await api.post("/api/sellers/register").send(validSellerInput);
    const buyer = await loginAs("buyer", "buyer123");

    const detail = await api.get("/api/sellers/1").set(auth(buyer.token));
    expect(detail.status).toBe(200);
    expect(detail.body.data).toMatchObject({
      id: 1,
      accountId: 2,
      account: "seller",
      name: "演示卖家",
      phone: "138****0002",
      shopName: "校园数码铺",
      status: 1,
    });

    const byShop = await api
      .get("/api/sellers/page")
      .query({ keyword: "书店" })
      .set(auth(buyer.token));
    expect(byShop.body.data.total).toBe(1);
    expect(byShop.body.data.items[0]).toMatchObject({
      id: 2,
      account: "new_seller",
      shopName: "校园书店",
      phone: "139****5678",
    });

    const byAccount = await api
      .get("/api/sellers/page")
      .query({ keyword: "SELLER", status: 1 })
      .set(auth(buyer.token));
    expect(byAccount.body.data.total).toBe(2);
  });

  it("updates own seller profile partially and rejects others", async () => {
    const buyer = await loginAs("buyer", "buyer123");
    const seller = await loginAs("seller", "seller123");

    const forbidden = await api
      .put("/api/sellers/1")
      .set(auth(buyer.token))
      .send({ shopName: "篡改" });
    expect(forbidden.status).toBe(403);

    const updated = await api
      .put("/api/sellers/1")
      .set(auth(seller.token))
      .send({ name: "改名卖家", shopName: "新店铺" });
    expect(updated.status).toBe(200);
    expect(updated.body.data).toMatchObject({
      id: 1,
      name: "改名卖家",
      phone: "138****0002",
      shopName: "新店铺",
    });
    expect(updated.body.data).not.toHaveProperty("passwordHash");

    const phoneConflict = await api
      .put("/api/sellers/1")
      .set(auth(seller.token))
      .send({ phone: "13800000001" });
    expect(phoneConflict.status).toBe(409);
    expect(phoneConflict.body.code).toBe(ErrorCode.PHONE_CONFLICT);
  });

  it("updates own seller status and forbids others", async () => {
    const buyer = await loginAs("buyer", "buyer123");
    const seller = await loginAs("seller", "seller123");

    const forbidden = await api
      .put("/api/sellers/1/status")
      .set(auth(buyer.token))
      .send({ status: 0 });
    expect(forbidden.status).toBe(403);

    const updated = await api
      .put("/api/sellers/1/status")
      .set(auth(seller.token))
      .send({ status: 0 });
    expect(updated.status).toBe(200);
    expect(updated.body.data.status).toBe(0);
  });
});

describe("store reset", () => {
  it("restores seed state and deterministic ids", async () => {
    await api.post("/api/buyers/register").send(validBuyerInput);
    expect(store.accounts).toHaveLength(3);
    expect(store.nextProductId()).toBe(25);

    resetStore();

    expect(store.accounts).toHaveLength(2);
    expect(store.buyers).toHaveLength(1);
    expect(store.products).toHaveLength(24);
    expect(store.orders).toHaveLength(2);
    expect(store.payments).toHaveLength(0);
    expect(store.nextAccountId()).toBe(3);
    expect(store.nextBuyerId()).toBe(2);
    expect(store.nextSellerId()).toBe(2);
    expect(store.nextProductId()).toBe(25);
    expect(store.nextOrderId()).toBe(3);
    expect(store.nextPaymentId()).toBe("PAY0000000001");
  });
});
