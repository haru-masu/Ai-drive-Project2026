import type { RequestHandler } from "express";
import { getAiHistory } from "./aiModel";
import { AiError } from "./aiError";

export const listAiHistory: RequestHandler = async (_req, res, next) => {
  try {
    const items = await getAiHistory();

    res.status(200).json({
      success: true,
      items,
    });
  } catch {
    next(new AiError(500, "DB_FAILED", "履歴の取得に失敗しました。"));
  }
};
