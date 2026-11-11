import { randomUUID } from "node:crypto";
import type { RequestHandler, ErrorRequestHandler } from "express";
import { AiError } from "./aiError";

export const assignRequestId: RequestHandler = (_req, res, next) => {
  res.locals.requestId = randomUUID();
  res.setHeader("X-Request-Id", res.locals.requestId);
  next();
};

export const requireAiDemo: RequestHandler = (_req, _res, next) => {
  if (process.env.AI_DEMO_ENABLED !== "true") {
    next(new AiError(503, "DEMO_DISABLED", "AI機能は現在停止しています。"));
    return;
  }

  next();
};

export const aiNotFound: RequestHandler = (_req, _res, next) => {
  next(new AiError(404, "NOT_FOUND", "APIが見つかりません。"));
};

export const aiErrorHandler: ErrorRequestHandler = (
  error: unknown,
  _req,
  res,
  next,
) => {
  if (res.headersSent) {
    next(error);
    return;
  }

  let publicError = new AiError(500, "INTERNAL_ERROR", "処理に失敗しました。");

  if (error instanceof AiError) {
    publicError = error;
  } else if (typeof error === "object" && error !== null && "type" in error) {
    if (error.type === "entity.parse.failed") {
      publicError = new AiError(
        400,
        "INVALID_JSON",
        "JSONの形式を確認してください。",
      );
    } else if (error.type === "entity.too.large") {
      publicError = new AiError(
        413,
        "PAYLOAD_TOO_LARGE",
        "送信内容が大きすぎます。",
      );
    }
  }

  const requestId = String(res.locals.requestId);

  // 質問本文・秘密情報・生例外は記録しない
  console.warn({
    requestId,
    stage: "ai-api",
    code: publicError.code,
  });

  res.status(publicError.status).json({
    success: false,
    error: {
      code: publicError.code,
      message: publicError.message,
    },
    requestId,
  });
};
