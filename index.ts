import { createServer } from "node:http";
import { Server } from "socket.io";
import chatRouter from "./src/apps/chat/chatRouter";
import { registerChatConnection } from "./src/apps/chat/chatController";
import type { NextFunction } from "express";
import conversationRouter from "./src/apps/ai/v2/conversationRouter";
import { AiError } from "./src/apps/ai/aiError";
import express, { Request, Response } from "express";
import path from "path";
import { pool } from "./db";
import todoRouter from "./src/apps/todo/todoRouter";
import aiRouter from "./src/apps/ai/aiRouter";
import {
  assignRequestId,
  requireAiDemo,
  aiNotFound,
  aiErrorHandler,
} from "./src/apps/ai/aiMiddleware";

const app = express();
const port = Number(process.env.PORT || 3000);
const server = createServer(app);
const io = new Server(server, { transports: ["websocket"] });
io.on("connection", registerChatConnection);

// EJS設定
app.set("view engine", "ejs");
app.set("views", path.join(process.cwd(), "views"));

app.use(
  "/api/ai/v2",
  assignRequestId,
    (_req: Request, _res: Response, next: NextFunction) => {
    if (process.env.AI_V2_DEMO_ENABLED !== "true") {
      next(new AiError(503, "DEMO_DISABLED", "AI V2は現在停止しています。"));
      return;
    }
    next();
  },
  express.json({ limit: 16384 }),
  conversationRouter,
  aiNotFound,
  aiErrorHandler,
);

// AI専用処理：既存のJSON解析より先に登録する
app.use(
  "/api/ai",
  assignRequestId,
  requireAiDemo,
  express.json({ limit: 16384 }),
  aiRouter,
  aiNotFound,
  aiErrorHandler,
);

// 既存機能のミドルウェア
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
// /chat を静的ディレクトリより先に処理する
app.use("/chat", chatRouter);
app.use(express.static(path.join(process.cwd(), "public")));

// TODO API
app.use("/api/v1/todos", todoRouter);

// トップページ
app.get("/", (_req: Request, res: Response): void => {
  res.render("index");
});

// TODO画面
app.get("/todo", (_req: Request, res: Response): void => {
  res.render("todo/index");
});

// DB接続確認
app.get("/api/db-check", async (_req, res) => {
  try {
    const result = await pool.query("SELECT 1 AS connection_test");

    res.json({
      status: "ok",
      database: result.rows[0].connection_test === 1 ? "connected" : "error",
    });
  } catch (error) {
    console.error("DB接続確認に失敗しました", error);

    res.status(503).json({
      status: "error",
      database: "unavailable",
    });
  }
});

type Product = {
  id: number;
  name: string;
  price: number;
};

// 商品一覧
app.get("/db-sample", async (_req, res) => {
  try {
    const result = await pool.query<Product>(
      "SELECT id, name, price FROM products ORDER BY id",
    );

    res.render("db-sample", {
      products: result.rows,
    });
  } catch (error) {
    console.error("商品一覧の取得に失敗しました", error);
    res.status(503).send("商品一覧を表示できません");
  }
});

// サーバー起動
server.listen(port, (): void => {
  console.log(`Server started: http://localhost:${port}`);
});
