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

export async function history() {
  const client = await pool.connect();
  try {
    return await getChatHistory(client, room);
  } finally {
    client.release();
  }
}

export async function post(name: string, comment: string) {
  const client = await pool.connect();
  try {
    return await saveChatMessage(client, room, name, comment);
  } finally {
    client.release();
  }
}
