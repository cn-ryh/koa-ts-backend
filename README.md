# campus-market 后端（koa-ts-backend）

为 [`../campus-market`](../campus-market)（Next.js 校园好物市集前端）提供本地可运行的 **Node.js + TypeScript + Koa** 后端。业务范围参考 `../lzu-first-stage` 三个 PRD，覆盖用户域（账号 / 买家 / 卖家）、商品域（类目、发布、上下架、库存防超卖）、订单与支付域（服务端计价、快照、状态机、支付幂等与轮询）。

- 统一响应信封：`{ code: 0, message: "ok", data }`；错误：`{ code: <number>, message, data: null }`
- 金额统一使用整数**分**
- 数据保存在进程内存中，重启自动恢复种子数据
- 不依赖数据库或外部中间件，`pnpm dev` 即可联调

## 环境要求

- Node.js >= 22.12
- pnpm >= 12

## 快速开始

```bash
cd koa-ts-backend
pnpm install
cp .env.example .env
pnpm dev
```

默认监听 `http://127.0.0.1:3000`（`HOST=0.0.0.0`、`PORT=3000`）。启动后可检查：

```bash
curl http://127.0.0.1:3000/health
```

> `.npmrc` 默认使用 npm 官方源；如需镜像源可自行修改。

## 常用脚本

| 命令              | 说明                                          |
| ----------------- | --------------------------------------------- |
| `pnpm dev`        | tsx 启动开发服务，文件变更自动重启            |
| `pnpm build`      | 使用 `tsconfig.build.json` 编译到 `dist/`     |
| `pnpm start`      | 运行编译后的生产代码（`node dist/index.js`）  |
| `pnpm typecheck`  | TypeScript 类型检查                           |
| `pnpm lint`       | ESLint 检查                                   |
| `pnpm lint:fix`   | 自动修复 ESLint 问题                          |
| `pnpm format`     | Prettier 格式化                               |
| `pnpm test`       | 运行 Vitest + Supertest 测试                  |
| `pnpm test:watch` | 监听模式运行测试                              |
| `pnpm check`      | 依次执行 `lint`、`typecheck`、`test`          |

## 环境变量

复制 `.env.example` 为 `.env` 后按需修改，启动时由 Zod 校验：

| 变量                | 默认值                                    | 说明                                                         |
| ------------------- | ----------------------------------------- | ------------------------------------------------------------ |
| `NODE_ENV`          | `development`                             | `development` / `test` / `production`                        |
| `HOST`              | `0.0.0.0`                                 | 监听地址                                                     |
| `PORT`              | `3000`                                    | 监听端口                                                     |
| `LOG_LEVEL`         | `info`                                    | pino 日志级别（`test` 环境固定静默）                         |
| `CORS_ORIGIN`       | `*`                                       | 允许跨域来源，可填单个来源如 `http://localhost:3001`         |
| `TRUST_PROXY`       | `false`                                   | 是否信任反向代理 `X-Forwarded-*`                             |
| `JWT_SECRET`        | `campus-market-dev-secret-change-me-2026` | HS256 Token 签名密钥，至少 32 字符，生产环境务必更换         |
| `TOKEN_TTL_SECONDS` | `86400`                                   | Token 有效期（秒），默认 24 小时                             |
| `PAYMENT_DELAY_MS`  | `2500`                                    | 模拟支付延迟（毫秒），轮询经过此延迟后由 `processing` 变 `paid` |

## 演示账号与种子数据

| 角色 | 登录账号 | 密码      | 说明                                           |
| ---- | -------- | --------- | ---------------------------------------------- |
| 买家 | `buyer`  | `buyer123` | `accountId=1`，`buyerId=1`（演示买家）        |
| 卖家 | `seller` | `seller123` | `accountId=2`，`sellerId=1`，店铺「校园数码铺」 |

种子数据（见 `src/store/store.ts`）：

- 账号 2 个、买家档案 1 个、卖家档案 1 个
- 商品 24 个（id 1~24，覆盖 5 个类目与 `on`/`off` 状态；均归属演示卖家 `sellerId=1`，其中 id 7 库存为 1、id 4 库存为 0、id 5/8/18 已下架）
- 订单 2 笔（均归属演示买家：id 1 已支付，id 2 待支付）
- 支付单 0 笔
- 类目枚举：`数码`、`图书`、`服饰`、`食品`、`文具`

## 接口总览

除特别标注外，接口均返回统一信封。`需登录` 表示需要 `Authorization: Bearer <token>`。

### 健康检查与重置

| 方法 | 路径         | 鉴权   | 说明                                              |
| ---- | ------------ | ------ | ------------------------------------------------- |
| GET  | `/`          | 公开   | 服务基本信息与接口索引                            |
| GET  | `/health`    | 公开   | 健康检查                                          |
| POST | `/api/_reset` | 公开   | 仅非生产环境：恢复种子数据，返回 `{ products, orders, payments }`；生产环境返回 `403` |

### 用户域（账号 / 买家 / 卖家）

| 方法 | 路径                              | 鉴权         | 说明                                                           |
| ---- | --------------------------------- | ------------ | -------------------------------------------------------------- |
| POST | `/api/accounts/login`             | 公开         | 账号密码登录，返回 `LoginResult`：`token, accountId, userId, role, name` |
| POST | `/api/accounts/create`            | 需登录       | 创建账号并指定角色 `BUYER` / `SELLER`（卖家必须提供 `shopName`） |
| GET  | `/api/accounts/page`              | 需登录       | 账号分页，支持 `keyword`（账号/姓名）、`status`、`page`、`pageSize` / `size` |
| GET  | `/api/accounts/:accountId`        | 需登录       | 账号详情，手机号脱敏，不返回密码哈希                           |
| PUT  | `/api/accounts/:accountId/status` | 需登录（仅本人） | 启停账号，`{ status: 0 \| 1 }`                             |
| PUT  | `/api/accounts/:accountId/password` | 需登录（仅本人） | 修改密码，`{ oldPassword, newPassword }`，校验原密码         |
| POST | `/api/buyers/register`            | 公开         | 注册买家，原子创建账号 + 买家档案，返回脱敏手机号              |
| GET  | `/api/buyers/page`                | 需登录       | 买家分页，支持 `keyword`（姓名/手机号/账号）、`status`          |
| GET  | `/api/buyers/:buyerId`            | 需登录       | 买家详情，手机号脱敏                                           |
| PUT  | `/api/buyers/:buyerId`            | 需登录（仅本人） | 局部更新 `name`、`phone`、`cooperationStatus`（1 合作中 / 2 终止） |
| PUT  | `/api/buyers/:buyerId/status`     | 需登录（仅本人） | 启停买家档案，`{ status: 0 \| 1 }`                         |
| POST | `/api/sellers/register`           | 公开         | 注册卖家，原子创建账号 + 卖家档案（必填 `shopName`）            |
| GET  | `/api/sellers/page`               | 需登录       | 卖家分页，支持 `keyword`（姓名/手机号/店铺名/账号）、`status`   |
| GET  | `/api/sellers/:sellerId`          | 需登录       | 卖家详情，手机号脱敏                                           |
| PUT  | `/api/sellers/:sellerId`          | 需登录（仅本人） | 局部更新 `name`、`phone`、`shopName`                        |
| PUT  | `/api/sellers/:sellerId/status`   | 需登录（仅本人） | 启停卖家档案，`{ status: 0 \| 1 }`                         |

### 商品域

| 方法  | 路径                       | 鉴权         | 说明                                                                 |
| ----- | -------------------------- | ------------ | -------------------------------------------------------------------- |
| GET   | `/api/categories`          | 公开         | 商品类目枚举                                                         |
| GET   | `/api/products`            | 公开         | 商品分页 `{ total, page, pageSize, items }`，支持 `keyword`（标题）、`status`（`on`/`off`）、`category`、`page`、`pageSize`（默认 50，最大 50） |
| GET   | `/api/products/:id`        | 公开         | 商品详情                                                             |
| POST  | `/api/products`            | 需登录（仅卖家） | 发布商品：`title, price, stock, category, description`；创建后默认 `status: "on"` |
| PATCH | `/api/products/:id/status` | 需登录（仅卖家且仅本人商品） | 上下架 `{ status: "on" \| "off" }`，返回 `{ id, status }` |

商品字段与前端契约一致：`id, title, price, stock, category, status, sellerName, description`，不返回内部 `sellerId` 等字段。商品校验规则：标题 1~50 字、价格为正整数分、库存 0~999 的整数、类目必须在枚举内、描述最多 200 字。当前未提供修改价格/标题的接口，仅支持上下架。

### 订单域

| 方法 | 路径                    | 鉴权         | 说明                                                                     |
| ---- | ----------------------- | ------------ | ------------------------------------------------------------------------ |
| POST | `/api/orders`           | 需登录（仅买家） | 下单 `{ productId, quantity }`，服务端取价并保存商品快照，返回 `201` |
| GET  | `/api/orders`           | 需登录（仅买家） | 当前买家订单分页，支持 `page`、`pageSize`（默认 10，最大 50）、`status`（`created`/`paid`/`cancelled`） |
| GET  | `/api/orders/:id`       | 需登录（仅买家本人订单） | 订单详情（读取下单时快照）                                      |
| POST | `/api/orders/:id/cancel` | 需登录（仅买家本人订单） | 取消待支付订单并回补库存，仅 `created → cancelled`               |

订单字段与前端契约一致：`id, orderNo, productId, productTitle, quantity, unitPrice, totalAmount, status, createdAt, paidAt`。

### 支付域

| 方法 | 路径                                   | 鉴权         | 说明                                                                 |
| ---- | -------------------------------------- | ------------ | -------------------------------------------------------------------- |
| POST | `/api/payments`                        | 需登录（仅买家） | 发起支付 `{ orderId, method: "alipay" \| "wechat" }`；同一待支付订单重复调用复用同一 `paymentId` |
| GET  | `/api/payments/:paymentId`             | 需登录（仅买家本人支付单） | 查询/轮询支付状态，达到 `PAYMENT_DELAY_MS` 后自动将支付单与订单置为 `paid` |
| POST | `/api/payments/:paymentId/mock-success` | 需登录（仅买家本人支付单） | 模拟支付成功回调，立即联动订单为 `paid`；重复调用幂等返回成功         |

支付字段与前端契约一致：`paymentId, orderId, amount, method, status, paidAt`。

## 统一响应与错误码

成功响应：

```json
{ "code": 0, "message": "ok", "data": {} }
```

错误响应（HTTP 状态码与业务码同时表达错误）：

```json
{ "code": 40001, "message": "请求参数不合法", "data": null }
```

常见业务码（完整定义见 `src/utils/error-codes.ts`）：

| HTTP | code    | 含义                                   |
| ---- | ------- | -------------------------------------- |
| 400  | `40001` | 请求参数不合法 / 请求体不是合法 JSON   |
| 400  | `40002` | 支付方式不合法（仅 `alipay` / `wechat`） |
| 401  | `401`   | 未登录、凭证无效/过期、账号或密码错误   |
| 403  | `403`   | 无权限（角色不符、非本人操作等）        |
| 403  | `40301` | 账号已被禁用                             |
| 403  | `40302` | 买家档案已被禁用                         |
| 403  | `40303` | 卖家档案已被禁用                         |
| 404  | `40400` | 接口不存在                               |
| 404  | `40401` | 商品不存在                               |
| 404  | `40402` | 订单不存在                               |
| 404  | `40403` | 支付单不存在                             |
| 404  | `40404` | 账号不存在                               |
| 404  | `40405` | 买家不存在                               |
| 404  | `40406` | 卖家不存在                               |
| 405  | `40500` | 请求方法不支持                           |
| 409  | `40901` | 库存不足                                 |
| 409  | `40902` | 商品已下架                               |
| 409  | `40903` | 订单已支付，请勿重复支付                 |
| 409  | `40904` | 非法状态流转                             |
| 409  | `40905` | 账号已存在                               |
| 409  | `40906` | 手机号已被使用                           |
| 500  | `50000` | 服务器内部错误                           |

每次请求会生成或透传 `x-request-id` 并写入响应头与日志。日志仅记录请求方法、路径、状态码、耗时等元数据，不打印明文密码、Token 或请求体。

## 金额与支付轮询说明

- 所有接口中的金额字段（`price`、`unitPrice`、`totalAmount`、`amount`）均为**整数分**；前端展示时自行转换为 `¥xx.xx`。
- 下单金额只由服务端根据商品实时单价 × 数量计算，忽略客户端传入的价格/总金额字段。
- 创建支付后支付单初始状态为 `processing`；查询支付单时若距离 `startedAt` 已超过 `PAYMENT_DELAY_MS`（默认 `2500ms`），支付单转为 `paid` 并把对应订单同步置为 `paid`、写入 `paidAt`。
- 前端（`campus-market`）每秒轮询一次 `GET /api/payments/:paymentId`，最多 10 次；默认 2500ms 延迟下，约在第 4 次轮询（约 3 秒）返回 `paid`。
- 如需立即完成，可调用 `POST /api/payments/:paymentId/mock-success`（同样幂等）。也可调整 `.env` 的 `PAYMENT_DELAY_MS` 加快本地联调。

## 核心业务规则

- **安全与脱敏**：密码使用 `scrypt` 加盐哈希保存；任何接口都不返回 `passwordHash` / 明文密码；账号、买家、卖家详情与列表中的手机号统一脱敏（如 `138****0001`）。登录账号与手机号全局唯一。
- **禁用拦截**：被禁用的账号无法登录，已签发 Token 访问受保护接口返回 `403`；被禁用的买家/卖家档案无法登录、下单或发布/上下架商品。新注册的用户默认启用（`status: 1`）。
- **商品规则**：类目枚举校验、价格/库存/标题/描述校验；仅启用卖家可发布和上下架商品，且只能操作归属于自己卖家的商品。
- **库存原子扣减与防超卖**：扣减库存为同步校验+扣减（单线程事件循环内无 `await` 间隙），库存不足或商品下架时明确拒绝，10 个并发请求抢最后 1 件库存恰有 1 个成功且库存不为负。下单在扣库存后若生成订单失败会回补库存并记录日志。
- **订单快照**：下单时固化 `productTitle`、`unitPrice`、`totalAmount`；后续商品改价、改名或下架不影响历史订单详情。
- **订单状态机**：只允许 `created → paid`（支付成功）与 `created → cancelled`（取消订单）；`paid` / `cancelled` 为终态，再次取消或支付返回 `409`。取消待支付订单会回补库存。
- **支付幂等与状态联动**：同一订单最多一笔支付单；待支付订单重复发起支付（包括不同 `method` 或并发发起）复用同一 `paymentId` 与 `processing` 状态。`mock-success` 将 `processing → paid` 并联动订单 `created → paid`；重复回调直接返回成功且不重复修改 `paidAt`；`failed` 支付单不可转为成功；已支付/已取消订单不可再发起支付。
- **访问控制**：除登录、买家/卖家注册、公开商品浏览与健康检查外均需 Bearer Token。订单与支付接口仅买家可操作，商品发布/上下架仅卖家可操作；本人账号的启停/改密与本人资料修改限制为当前登录用户。

## 内存存储与重置说明

- 数据保存在 `src/store/store.ts` 的单例内存 `Store` 中，**进程重启即恢复种子数据**。
- 非生产环境提供 `POST /api/_reset` 将全部内存数据（账号、买家、卖家、商品、订单、支付单及自增序号）恢复为种子状态，返回 `{ products: 24, orders: 2, payments: 0 }`，行为与原始 mock 一致，无需登录。
- `NODE_ENV=production` 时该路由返回 `403`（`code: 403`），不会重置数据。

## 测试与检查

```bash
pnpm check   # lint + typecheck + 全部测试
pnpm build   # 编译到 dist/
pnpm start   # 运行构建产物
```

测试位于 `test/`：

- `app.test.ts`：健康检查、统一错误信封、404/405
- `auth.test.ts`：密码/Token 工具、种子数据、注册登录、唯一性、脱敏、禁用、分页、局部更新、账号管理
- `product.test.ts`：公开商品查询、发布校验、上下架、卖家归属、库存服务测试
- `order-payment.test.ts`：权限守卫、下单计价、快照、取消回补、支付幂等、轮询、mock-success、并发防超卖与补偿
- `e2e.test.ts`：通过 `createApp` + Supertest 覆盖公开浏览、买家注册→下单→支付闭环、卖家发布→上下架→订单快照、禁用拦截、权限/库存/状态机异常、10 买家并发抢最后 1 件、`/api/_reset` 与生产禁用

## 与 campus-market 前端对接

前端通过 `lib/config.ts` 读取环境变量，默认 `mock` 模式指向原始 mock 服务（`http://127.0.0.1:3001`）。要对接到本后端，请在前端 `campus-market` 目录创建或修改 `.env.local`：

```dotenv
NEXT_PUBLIC_API_MODE=gateway
NEXT_PUBLIC_GATEWAY_BASE_URL=http://127.0.0.1:3000
```

然后启动本后端（`pnpm dev`）和前端（`yarn dev`）：

1. 打开登录页使用演示账号登录：买家 `buyer / buyer123`，卖家 `seller / seller123`；登录成功后前端自动携带 `Authorization: Bearer <token>`。
2. 商品浏览、搜索、详情无需登录；购买、订单列表/详情、支付轮询使用买家 Token；发布商品与上下架使用卖家 Token（买家 Token 会被拒绝并提示无权限）。
3. 前端登录后按 `LoginResult` 保存 `token, accountId, userId, role, name`；本服务的登录响应字段与之完全一致。
4. 前端支付弹窗创建支付后每秒轮询，最多 10 次；本服务默认 2500ms 后返回 `paid`，订单同步变为 `paid`。
5. 联调前需要恢复初始数据时执行：

```bash
curl -X POST http://127.0.0.1:3000/api/_reset
```

> 说明：前端 `gateway` 模式最初用于指向 Spring Cloud Gateway（默认 `http://127.0.0.1:8080`），这里直接将 `NEXT_PUBLIC_GATEWAY_BASE_URL` 指向本服务 `http://127.0.0.1:3000` 即可，无需额外网关。

## 目录结构

```text
.
├── src
│   ├── app.ts                  # Koa 应用组装（CORS、Helmet、BodyParser、错误处理等）
│   ├── index.ts                # 启动入口与优雅关闭
│   ├── config                  # 环境变量校验（env.ts）与 pino 日志（logger.ts）
│   ├── controllers             # 认证/用户、商品、订单、支付、重置、健康检查控制器
│   ├── middlewares             # 认证鉴权、错误处理、请求 ID、请求日志、404/405
│   ├── routes                  # 路由注册
│   ├── schemas                 # Zod 请求校验规则
│   ├── services                # 账号/买家/卖家、商品、订单、支付业务逻辑
│   ├── store                   # 内存存储、种子数据与类型定义
│   ├── types                   # Koa 状态类型扩展
│   └── utils                   # 统一响应、错误码、AppError、安全工具（scrypt/JWT/脱敏）
├── test                        # Vitest + Supertest 集成测试与 e2e 测试
├── .env.example                # 环境变量示例
├── Dockerfile
└── package.json
```

## 生产部署

```bash
pnpm build
NODE_ENV=production JWT_SECRET=<不少于32位随机密钥> pnpm start
```

或使用 Docker：

```bash
docker build -t koa-ts-backend .
docker run --rm -p 3000:3000 --env-file .env koa-ts-backend
```

生产环境下 `POST /api/_reset` 自动禁用；数据仍为内存存储，进程重启会恢复种子数据，如需持久化请将 `src/store/store.ts` 替换为数据库实现。
