import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { pool } from "../../db";
import { getChatHistory, saveChatMessage } from "../../src/apps/chat/chatModel";

async function check(): Promise<void> {
  const client = await pool.connect();
  const room = randomUUID();
  const other = randomUUID();
  try {
    await client.query("BEGIN");
    try {
      await client.query("INSERT INTO public.chat_rooms (room_id) VALUES ($1), ($2)", [room, other]);
      assert.deepEqual(await getChatHistory(client, room), []);
      const expected = [];
      for (let i = 1; i <= 21; i++) {
        const msg = await saveChatMessage(client, room, " テスト ", "投稿" + i);
        assert.equal(msg.name, "テスト");
        assert.equal(msg.comment, "投稿" + i);
        assert.equal(msg.roomId, room);
        expected.push(msg);
      }
      await saveChatMessage(client, other, "別室", "混入しないこと");
      assert.deepEqual(await getChatHistory(client, room), expected.slice(1));
      console.log("PASS: empty, save, latest 20 (2-21), room isolation");
    } finally {
      await client.query("ROLLBACK");
    }
    const result = await client.query("SELECT room_id FROM public.chat_rooms WHERE room_id IN ($1,$2)", [room, other]);
    assert.equal(result.rows.length, 0);
    console.log("PASS: rollback");
  } finally {
    client.release();
  }
}

check().catch((e: unknown) => {
  const code = (e as { code?: string })?.code;
  console.error("FAIL:", code || "check database and schema");
  process.exitCode = 1;
}).finally(() => pool.end());
