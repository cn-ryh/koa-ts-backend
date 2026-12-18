import Router from "@koa/router";
import {
  createProduct,
  getProduct,
  listCategories,
  listProducts,
  updateProductStatus,
} from "../controllers/product.controller.js";
import { requireAuth } from "../middlewares/auth.js";

export const productRouter = new Router();

productRouter.get("/api/categories", listCategories);
productRouter.get("/api/products", listProducts);
productRouter.get("/api/products/:id", getProduct);
productRouter.post("/api/products", requireAuth(), createProduct);
productRouter.patch("/api/products/:id/status", requireAuth(), updateProductStatus);
