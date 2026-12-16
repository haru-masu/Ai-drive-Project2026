import { pool } from "../../../db";
import { getChatHistory, saveChatMessage } from "./chatModel";

export const room = "main";

export function parsePost(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return;
  const { name, comment } = value as Record<string, unknown>;
  if (typeof name !== "string" || typeof comment !== "string") return;
  const n = name.trim(), c = comment.trim();
  if (!n || !c || [...n].length > 20 || [...c].length > 500 ||
      n.includes("\0") || c.includes("\0")) return;
  return { name: n, comment: c };
}

import type { PoolClient } from "pg";
import { activeIds, since } from "./chatModel";

// すべてのプロセスが同じルーム行を先にロックする。
async function locked<T>(fn: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  let discard = false;
  try {
    await client.query("BEGIN");
    await client.query("SET LOCAL statement_timeout = '5s'");
    const row = await client.query("SELECT room_id FROM public.chat_rooms WHERE room_id=$1 FOR UPDATE", [room]);
    if (!row.rowCount) throw new Error("ROOM_MISSING");
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    try { await client.query("ROLLBACK"); } catch { discard = true; }
    throw error;
  } finally {
    client.release(discard);
  }
}

export function reserve(id: string) {
  return locked(async client => {
    await client.query("DELETE FROM public.chat_seats WHERE room_id=$1 AND expires_at<=clock_timestamp()", [room]);
    const taken = await client.query<{slot:number; participant_id:string}>(
      "SELECT slot, participant_id FROM public.chat_seats WHERE room_id=$1", [room]);
    if (!taken.rows.some(r => r.participant_id === id)) {
      const slot = [1,2,3,4,5].find(n => !taken.rows.some(r => r.slot === n));
      if (!slot) return null;
      await client.query(
        "INSERT INTO public.chat_seats VALUES ($1,$2,$3,clock_timestamp()+interval '30 seconds')",
        [room, slot, id]);
    }
    const result = await client.query("SELECT COALESCE(MAX(id),0)::text AS cursor FROM public.chat_messages WHERE room_id=$1", [room]);
    return result.rows[0].cursor as string;
  });
}

export function release(id: string) {
  return pool.query("DELETE FROM public.chat_seats WHERE room_id=$1 AND participant_id=$2", [room,id]);
}

export function history(id: string) {
  return locked(async c => (await activeIds(c,room,[id],false)).has(id)
    ? getChatHistory(c,room) : null);
}

export function post(id: string, name: string, comment: string) {
  return locked(async c => (await activeIds(c,room,[id],false)).has(id)
    ? saveChatMessage(c,room,name,comment) : null);
}

export function sync(ids: string[], cursor: string, renew: boolean) {
  return locked(async c => ({
    messages: await since(c,room,cursor),
    active: await activeIds(c,room,ids,renew)
  }));
}
