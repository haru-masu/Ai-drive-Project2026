import { Router } from "express";
import { validateAiPrompt } from "../aiController";
import { AiError } from "../aiError";
import { generateConversationResponse } from "../aiService";
import {
  conversationExists,
  createConversation,
  getRecentTurns,
  listConversations,
  saveConversationTurn,
} from "./conversationModel";

const router = Router();

// 会話一覧を取得する。
router.get("/conversations", async (_req, res) => {
  const items = await listConversations();
  res.status(200).json({ success: true, items });
});

// 会話を作成する。
router.post("/conversations", async (req, res) => {
  const value: unknown = req.body?.title;
  const title = typeof value === "string" ? value.trim() : "";
  const length = Array.from(title).length;

  if (length < 1 || length > 50) {
    throw new AiError(
      400,
      "INVALID_INPUT",
      "会話名は1〜50文字で入力してください。",
    );
  }

  const item = await createConversation(title);
  res.status(201).json({ success: true, item });
});

// :id を使うGET・POSTの両方で、会話IDの形式と存在を確認する。
router.param("id", async (_req, _res, next, rawId: string) => {
  const id = Number(rawId);

  if (!/^[1-9]\d*$/.test(rawId) || id > 2147483647) {
    return next(
      new AiError(400, "INVALID_INPUT", "会話IDが正しくありません。"),
    );
  }

  try {
    if (!(await conversationExists(id))) {
      return next(
        new AiError(404, "NOT_FOUND", "会話が見つかりません。"),
      );
    }
  } catch {
    return next(
      new AiError(500, "DB_FAILED", "会話の確認に失敗しました。"),
    );
  }

  next();
});

// 選択した会話の最新20往復を、古い順に返す。
router.get("/conversations/:id/turns", async (req, res) => {
  const id = Number(req.params.id);
  const items = await getRecentTurns(id, 20);
  res.status(200).json({ success: true, items });
});

// 同じ会話の最新5往復をGeminiに渡し、今回の質問と回答を保存する。
router.post("/conversations/:id/turns", async (req, res) => {
  const id = Number(req.params.id);
  const prompt = validateAiPrompt(req.body?.prompt);

  const history = await getRecentTurns(id, 5).catch(() => {
    throw new AiError(500, "DB_FAILED", "会話履歴の取得に失敗しました。");
  });

  const response = await generateConversationResponse(history, prompt);

  if (response.trim().length === 0) {
    throw new AiError(502, "AI_FAILED", "AIの回答を取得できませんでした。");
  }

  const item = await saveConversationTurn(id, prompt, response).catch(() => {
    throw new AiError(500, "DB_FAILED", "質問と回答の保存に失敗しました。");
  });

  res.status(201).json({ success: true, item });
});

export default router;