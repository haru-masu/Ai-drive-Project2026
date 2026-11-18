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

export async function getAiHistory(): Promise<AiLog[]> {
  const result = await pool.query<AiLogRow>(
    `SELECT id, prompt, response_text, created_at
     FROM public.ai_qa_logs
     ORDER BY created_at DESC, id DESC
     LIMIT 20`,
  );

  return result.rows.map((row) => ({
    id: row.id,
    prompt: row.prompt,
    response: row.response_text,
    createdAt: row.created_at.toISOString(),
  }));
}
