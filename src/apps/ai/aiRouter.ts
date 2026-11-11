import { Router } from "express";
import type { RequestHandler } from "express";
import { AiError } from "./aiError";

const aiRouter = Router();

const notImplemented: RequestHandler = (_req, _res, next) => {
  next(new AiError(501, "NOT_IMPLEMENTED", "この機能は実装準備中です。"));
};

// TASK-02で履歴取得へ置き換える
aiRouter.get("/history", notImplemented);

// TASK-03で質問受付・保存へ置き換える
aiRouter.post("/ask", notImplemented);

export default aiRouter;
