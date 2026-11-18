import { Router } from "express";
import type { RequestHandler } from "express";
import { AiError } from "./aiError";
import { listAiHistory } from "./aiController";

const aiRouter = Router();

const notImplemented: RequestHandler = (_req, _res, next) => {
  next(new AiError(501, "NOT_IMPLEMENTED", "この機能は実装準備中です。"));
};

// 履歴取得
aiRouter.get("/history", listAiHistory);

// TASK-03で質問受付・保存へ置き換える
aiRouter.post("/ask", notImplemented);

export default aiRouter;
