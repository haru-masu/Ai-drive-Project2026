import type { RequestHandler } from "express";
import type { Socket } from "socket.io";
import { history, parsePost, post, room } from "./chatService";

export const showChat: RequestHandler = (_req, res) => {
  res.render("chat/index", { title: "リアルタイムチャット" });
};

// 工程Cはローカル1プロセス用。共有定員管理は工程D・Eで実装する。
const members = new Set<Socket>();
const fail = (code: string, message: string) => ({ ok: false, code, message });

export function registerChatConnection(socket: Socket): void {
  console.log("[chat] connected", socket.id);
  socket.on("disconnect", (reason) => {
    members.delete(socket);
    console.log("[chat] disconnected", socket.id, reason);
  });

  function handle(event: string, action: (data: unknown) => Promise<object>) {
    socket.on(event, async (data: unknown, ack: unknown) => {
      if (typeof ack !== "function") return;
      if (process.env.VERCEL || process.env.CHAT_LOCAL_ENABLED !== "true") {
        return ack(fail("DISABLED", "チャットのローカル設定を確認してください。"));
      }
      if (event !== "room:join" && !members.has(socket)) {
        return ack(fail("NOT_JOINED", "入室してください。"));
      }
      try {
        ack(await action(data));
      } catch {
        console.warn("[chat]", event, "DB_FAILED");
        ack(fail("DB_FAILED", "処理に失敗しました。履歴を再取得してください。"));
      }
    });
  }

  handle("room:join", async (data) => {
    if ((data as { roomId?: unknown } | null)?.roomId !== room) {
      return fail("INVALID_ROOM", "ルームを確認してください。");
    }
    if (!members.has(socket) && members.size >= 5) {
      return fail("ROOM_FULL", "満席です。空席ができたら再入室してください。");
    }
    members.add(socket);
    return { ok: true, roomId: room };
  });

  handle("chat:history", async () => ({ ok: true, items: await history() }));
  let busy = false;
  handle("chat:send", async (data) => {
    const input = parsePost(data);
    if (!input) return fail("INVALID_INPUT", "名前は1〜20文字、本文は1〜500文字です。");
    if (busy) return fail("BUSY", "送信中です。");
    busy = true;
    try {
      const saved = await post(input.name, input.comment);
      for (const peer of members) peer.emit("chat:new", saved);
      return { ok: true, id: saved.id };
    } finally {
      busy = false;
    }
  });
}
