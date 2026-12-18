import "koa";
import type { AuthContext } from "../middlewares/auth.js";

declare module "koa" {
  interface DefaultState {
    requestId: string;
    auth?: AuthContext;
  }
}
