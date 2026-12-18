import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { resetStore } from "../src/store/store.js";

const app = createApp();
const api = request(app.callback());

beforeEach(() => {
  resetStore();
});

describe("health endpoints", () => {
  it("returns the service health", async () => {
    const response = await api.get("/health").set("x-request-id", "test-request-id");

    expect(response.status).toBe(200);
    expect(response.headers["x-request-id"]).toBe("test-request-id");
    expect(response.body).toMatchObject({
      code: 0,
      message: "ok",
      data: { status: "ok" },
    });
    expect(response.body.data.timestamp).toBeTypeOf("string");
  });

  it("returns service root info", async () => {
    const response = await api.get("/");

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      code: 0,
      message: "ok",
      data: { name: "campus-market" },
    });
  });
});

describe("validation and errors", () => {
  it("rejects invalid login input with the new error envelope", async () => {
    const response = await api.post("/api/accounts/login").send({ account: "" });

    expect(response.status).toBe(400);
    expect(response.body).toMatchObject({
      code: 40001,
      data: null,
    });
    expect(response.body.message).toBe("请求参数不合法");
  });

  it("returns 401 for login with unknown account", async () => {
    const response = await api
      .post("/api/accounts/login")
      .send({ account: "nobody", password: "secret123" });

    expect(response.status).toBe(401);
    expect(response.body).toMatchObject({
      code: 401,
      data: null,
    });
    expect(response.body.message).toBeTypeOf("string");
  });
});

describe("unknown routes", () => {
  it("returns a JSON 404 response", async () => {
    const response = await api.get("/does-not-exist");

    expect(response.status).toBe(404);
    expect(response.body).toMatchObject({
      code: 40400,
      data: null,
    });
    expect(response.body.message).toBeTypeOf("string");
  });

  it("returns 405 for an unsupported method on an existing route", async () => {
    const response = await api.put("/health");

    expect(response.status).toBe(405);
    expect(response.body).toMatchObject({
      code: 40500,
      data: null,
    });
    expect(response.body.message).toBeTypeOf("string");
  });
});
