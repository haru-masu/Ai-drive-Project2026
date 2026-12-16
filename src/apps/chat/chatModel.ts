import type { PoolClient } from "pg";

export interface ChatMessage {
  id: string;
  roomId: string;
  name: string;
  comment: string;
  createdAt: string;
}

type Row = Omit<ChatMessage, "createdAt"> & { createdAt: Date };
const fields = 'id::text AS id, room_id AS "roomId", name, comment, created_at AS "createdAt"';

function toMessage(row: Row): ChatMessage {
  return { ...row, createdAt: row.createdAt.toISOString() };
}

// 呼び出し元のトランザクションを共有する。入室資格の判定はServiceで行う。
export async function saveChatMessage(
  client: PoolClient, roomId: string, name: string, comment: string,
): Promise<ChatMessage> {
  const result = await client.query<Row>(
    `INSERT INTO public.chat_messages (room_id, name, comment)
     VALUES ($1, $2, $3) RETURNING ${fields}`,
    [roomId, name.trim(), comment.trim()],
  );
  return toMessage(result.rows[0]);
}

export async function getChatHistory(client: PoolClient, roomId: string): Promise<ChatMessage[]> {
  const result = await client.query<Row>(
    `SELECT ${fields} FROM (
       SELECT id, room_id, name, comment, created_at FROM public.chat_messages
       WHERE room_id = $1 ORDER BY created_at DESC, id DESC LIMIT 20
     ) AS recent ORDER BY recent.created_at ASC, recent.id ASC`,
    [roomId],
  );
  return result.rows.map(toMessage);
}

export async function since(client: PoolClient, roomId: string, after: string) {
  const result = await client.query<Row>(
    `SELECT ${fields} FROM public.chat_messages AS m
     WHERE room_id=$1 AND m.id>$2 ORDER BY m.id LIMIT 100`, [roomId, after]);
  return result.rows.map(toMessage);
}

export async function activeIds(client: PoolClient, roomId: string, ids: string[], renew: boolean) {
  const query = renew
    ? "UPDATE public.chat_seats SET expires_at=clock_timestamp()+interval '30 seconds'"
    : "SELECT participant_id FROM public.chat_seats";
  const result = await client.query<{participant_id:string}>(
    query + " WHERE room_id=$1 AND participant_id=ANY($2::uuid[]) AND expires_at>clock_timestamp()" +
    (renew ? " RETURNING participant_id" : ""), [roomId, ids]);
  return new Set(result.rows.map(row => row.participant_id));
}
