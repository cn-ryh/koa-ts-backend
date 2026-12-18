import Router from "@koa/router";
import {
  changePassword,
  createAccount,
  getAccount,
  getBuyer,
  getSeller,
  login,
  pageAccounts,
  pageBuyers,
  pageSellers,
  registerBuyer,
  registerSeller,
  updateAccountStatus,
  updateBuyer,
  updateBuyerStatus,
  updateSeller,
  updateSellerStatus,
} from "../controllers/auth.controller.js";
import { requireAuth } from "../middlewares/auth.js";

export const authRouter = new Router();

// Accounts
authRouter.post("/api/accounts/login", login);
authRouter.post("/api/accounts/create", requireAuth(), createAccount);
authRouter.get("/api/accounts/page", requireAuth(), pageAccounts);
authRouter.get("/api/accounts/:accountId", requireAuth(), getAccount);
authRouter.put("/api/accounts/:accountId/status", requireAuth(), updateAccountStatus);
authRouter.put("/api/accounts/:accountId/password", requireAuth(), changePassword);

// Buyers
authRouter.post("/api/buyers/register", registerBuyer);
authRouter.get("/api/buyers/page", requireAuth(), pageBuyers);
authRouter.get("/api/buyers/:buyerId", requireAuth(), getBuyer);
authRouter.put("/api/buyers/:buyerId", requireAuth(), updateBuyer);
authRouter.put("/api/buyers/:buyerId/status", requireAuth(), updateBuyerStatus);

// Sellers
authRouter.post("/api/sellers/register", registerSeller);
authRouter.get("/api/sellers/page", requireAuth(), pageSellers);
authRouter.get("/api/sellers/:sellerId", requireAuth(), getSeller);
authRouter.put("/api/sellers/:sellerId", requireAuth(), updateSeller);
authRouter.put("/api/sellers/:sellerId/status", requireAuth(), updateSellerStatus);
