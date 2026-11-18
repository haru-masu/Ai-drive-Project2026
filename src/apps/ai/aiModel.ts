import { pool } from "../../../db";

type AiLogRow = {
  id: number;
  prompt: string;
  response_text: string;
  created_at: Date;
};

export type AiLog = {
  id: number;
  prompt: string;
  response: string;
  createdAt: string;
};

function toAiLog(row: AiLogRow): AiLog {
  return {
    id: row.id,
    prompt: row.prompt,
    response: row.response_text,
    createdAt: row.created_at.toISOString(),
  };
}

export async function getAiHistory(): Promise<AiLog[]> {
  const result = await pool.query<AiLogRow>(
    `SELECT id, prompt, response_text, created_at
     FROM public.ai_qa_logs
     ORDER BY created_at DESC, id DESC
     LIMIT 20`,
  );

  return result.rows.map(toAiLog);
}

export async function saveAiLog(
  prompt: string,
  response: string,
): Promise<AiLog> {
  const result = await pool.query<AiLogRow>(
    `INSERT INTO public.ai_qa_logs (prompt, response_text)
     VALUES ($1, $2)
     RETURNING id, prompt, response_text, created_at`,
    [prompt, response],
  );

  const [row] = result.rows;
  if (!row) {
    throw new Error("質問と回答の保存結果を取得できませんでした。");
  }

  return toAiLog(row);
}
