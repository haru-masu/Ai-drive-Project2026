import { pool } from "../../../../db";

type Conversation = {
  id: number;
  title: string;
  createdAt: Date;
};

type ConversationTurn = {
  id: number;
  conversationId: number;
  prompt: string;
  response: string;
  createdAt: Date;
};

export async function createConversation(title: string): Promise<Conversation> {
  const result = await pool.query<Conversation>(
    `INSERT INTO public.ai_conversations (title)
     VALUES ($1)
     RETURNING id, title, created_at AS "createdAt"`,
    [title],
  );
  return result.rows[0];
}

export async function listConversations(): Promise<Conversation[]> {
  const result = await pool.query<Conversation>(
    `SELECT id, title, created_at AS "createdAt"
     FROM public.ai_conversations
     ORDER BY id DESC`,
  );
  return result.rows;
}

export async function conversationExists(id: number): Promise<boolean> {
  const result = await pool.query(
    `SELECT 1 FROM public.ai_conversations WHERE id = $1`,
    [id],
  );
  return result.rows.length > 0;
}

export async function getRecentTurns(
  conversationId: number,
  limit: 5 | 20,
): Promise<ConversationTurn[]> {
  const result = await pool.query<ConversationTurn>(
    `SELECT id, conversation_id AS "conversationId",
            prompt, response_text AS response, created_at AS "createdAt"
     FROM public.ai_conversation_turns
     WHERE conversation_id = $1
     ORDER BY id DESC
     LIMIT $2`,
    [conversationId, limit],
  );
  return result.rows.reverse();
}

export async function saveConversationTurn(
  conversationId: number,
  prompt: string,
  response: string,
): Promise<ConversationTurn> {
  const result = await pool.query<ConversationTurn>(
    `INSERT INTO public.ai_conversation_turns
       (conversation_id, prompt, response_text)
     VALUES ($1, $2, $3)
     RETURNING id,
               conversation_id AS "conversationId",
               prompt,
               response_text AS response,
               created_at AS "createdAt"`,
    [conversationId, prompt, response],
  );

  return result.rows[0];
}