import type { RequestHandler } from "express";
import { getAiHistory, saveAiLog } from "./aiModel";
import { AiError } from "./aiError";
import { generateMockAiResponse } from "./aiService";

export function validateAiPrompt(value: unknown): string {
  const prompt = typeof value === "string" ? value.trim() : "";
  const length = Array.from(prompt).length;

  if (length < 1 || length > 2_000) {
    throw new AiError(400, "INVALID_INPUT", "質問内容を確認してください。");
  }

  return prompt;
}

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

export const askAi: RequestHandler = async (req, res, next) => {
  try {
    const body: unknown = req.body;
    if (typeof body !== "object" || body === null || Array.isArray(body)) {
      throw new AiError(400, "INVALID_INPUT", "質問内容を確認してください。");
    }

    const prompt = validateAiPrompt(
      "prompt" in body ? body.prompt : undefined,
    );
    const response = generateMockAiResponse();

    if (response.trim().length === 0) {
      throw new AiError(502, "AI_FAILED", "AIの回答を取得できませんでした。");
    }

    const item = await saveAiLog(prompt, response).catch(() => {
      throw new AiError(500, "DB_FAILED", "質問と回答の保存に失敗しました。");
    });

    res.status(201).json({ success: true, item });
  } catch (error) {
    next(error);
  }
};
