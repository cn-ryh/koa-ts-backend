# koa-ts-backend

一个可直接开始开发的 **Node.js + TypeScript + Koa** 后端项目模板。使用 pnpm 管理依赖，内置配置校验、结构化日志、统一响应格式、错误处理、请求 ID、参数校验和测试。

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

服务默认运行在 <http://localhost:3000>。

```bash
curl http://localhost:3000/health
```

> 项目内的 `.npmrc` 默认使用 npm 官方源；如需切换到镜像源，修改该文件即可。

## 常用脚本

| 命令              | 说明                                    |
| ----------------- | --------------------------------------- |
| `pnpm dev`        | 使用 tsx 启动开发服务，文件变更自动重启 |
| `pnpm build`      | 编译 TypeScript 到 `dist/`              |
| `pnpm start`      | 运行编译后的生产代码                    |
| `pnpm typecheck`  | 类型检查，不生成文件                    |
| `pnpm lint`       | ESLint 检查                             |
| `pnpm lint:fix`   | 自动修复 ESLint 问题                    |
| `pnpm format`     | Prettier 格式化                         |
| `pnpm test`       | 运行测试                                |
| `pnpm test:watch` | 监听模式运行测试                        |
| `pnpm check`      | 依次执行 lint、类型检查和测试           |

## 环境变量

复制 `.env.example` 为 `.env` 后按需修改：

| 变量          | 默认值        | 说明                                            |
| ------------- | ------------- | ----------------------------------------------- |
| `NODE_ENV`    | `development` | 运行环境：`development` / `test` / `production` |
| `HOST`        | `0.0.0.0`     | 监听地址                                        |
| `PORT`        | `3000`        | 监听端口                                        |
| `LOG_LEVEL`   | `info`        | pino 日志级别                                   |
| `CORS_ORIGIN` | `*`           | 允许的跨域来源                                  |
| `TRUST_PROXY` | `false`       | 是否信任反向代理的 `X-Forwarded-*` 头           |

环境变量会在启动时通过 Zod 校验，配置错误会直接退出并输出明确提示。

## API

### `GET /`

返回服务基本信息。

### `GET /health`

健康检查：

```json
{
  "success": true,
  "data": {
    "status": "ok",
    "uptime": 12,
    "timestamp": "2026-12-15T12:00:00.000Z"
  },
  "requestId": "6f1c2f0e-..."
}
```

### `GET /api/v1`

返回 API 信息。

### `GET /api/v1/users`

返回用户列表。当前使用内存数据，重启后重置。

```bash
curl http://localhost:3000/api/v1/users
```

### `GET /api/v1/users/:id`

按 UUID 查询用户，不存在时返回 `404`。

### `POST /api/v1/users`

创建用户：

```bash
curl -X POST http://localhost:3000/api/v1/users \
  -H 'Content-Type: application/json' \
  -d '{"name":"Charlie","email":"charlie@example.com"}'
```

成功返回 `201`。请求体校验失败返回 `400`，邮箱重复返回 `409`。

## 响应格式

成功：

```json
{
  "success": true,
  "data": {},
  "requestId": "..."
}
```

失败：

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request validation failed",
    "details": {
      "formErrors": [],
      "fieldErrors": {
        "email": ["Invalid email address"]
      }
    }
  },
  "requestId": "..."
}
```

每次请求都会生成或透传 `x-request-id`，并写入响应头与日志，便于链路排查。

## 目录结构

```text
.
├── src
│   ├── app.ts                  # Koa 应用组装
│   ├── index.ts                # 启动入口与优雅关闭
│   ├── config
│   │   ├── env.ts              # 环境变量校验
│   │   └── logger.ts           # pino 日志
│   ├── controllers             # 控制器
│   ├── middlewares             # 请求 ID、日志、错误处理、404
│   ├── routes                  # 路由
│   ├── schemas                 # Zod 校验规则
│   ├── services                # 业务逻辑（当前为内存示例）
│   ├── types                   # 类型扩展
│   └── utils                   # 响应、错误、校验工具
├── test                        # Vitest + Supertest 集成测试
├── Dockerfile
└── package.json
```

## 生产部署

```bash
pnpm build
NODE_ENV=production pnpm start
```

或使用 Docker：

```bash
docker build -t koa-ts-backend .
docker run --rm -p 3000:3000 --env-file .env koa-ts-backend
```

## 后续扩展建议

- 将 `src/services/user.service.ts` 替换为数据库实现（Prisma、Drizzle、TypeORM 等）
- 增加 JWT / Session 鉴权中间件
- 增加 OpenAPI / Swagger 文档
- 将日志接入 ELK、Loki 或云日志服务
- 在 CI 中执行 `pnpm check`
