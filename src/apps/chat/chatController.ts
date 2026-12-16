import { randomUUID } from "node:crypto";
import type { RequestHandler } from "express";
import type { Socket } from "socket.io";
import { history, parsePost, post, room, reserve, release, sync } from "./chatService";

export const showChat: RequestHandler = (_req, res) => {
  res.render("chat/index", { title: "リアルタイムチャット" });
};

type Member = { id: string; cursor: string };
const members = new Map<Socket, Member>();
const fail = (code: string, message: string) => ({ ok: false, code, message });
const lost = fail("NOT_JOINED", "再入室してください。");
const unavailable = fail("DB_FAILED", "DBと通信できません。再入室し、履歴を確認してください。");

function remove(socket: Socket) {
  const member = members.get(socket);
  members.delete(socket);
  if (member) void release(member.id).catch(() => console.warn("[chat] release failed"));
}

let syncing = false, pending = false, nextRenewal = 0;
async function refresh() {
  if (!members.size) return;
  if (syncing) { pending = true; return; }
  syncing = true;
  const group = [...members];
  try {
    const start = group.map(([,m]) => m.cursor).reduce((a,b) => BigInt(a)<BigInt(b) ? a : b);
    const now = Date.now();
    const renew = now >= nextRenewal;
    const {active,messages} = await sync(group.map(([,m]) => m.id),start,renew);
    if (renew) nextRenewal = now + 10000;
    for (const [socket,member] of group) {
      if (members.get(socket) !== member) continue;
      if (!active.has(member.id)) {
        remove(socket);
        socket.emit("room:lost", lost);
        continue;
      }
      for (const msg of messages) {
        if (BigInt(msg.id) <= BigInt(member.cursor)) continue;
        socket.emit("chat:new", msg);
        member.cursor = msg.id;
      }
    }
    if (messages.length === 100) pending = true;
  } catch {
    console.warn("[chat] sync failed");
    for (const [socket,m] of group) {
      if (members.get(socket) !== m) continue;
      remove(socket);
      socket.emit("room:lost", unavailable);
    }
  } finally {
    syncing = false;
    if (pending) { pending = false; void refresh(); }
  }
}
setInterval(() => void refresh(), 2000).unref();

export function registerChatConnection(socket: Socket): void {
  console.log("[chat] connected", socket.id);
  socket.on("disconnect", () => remove(socket));
  let busy = false;
  function handle(event: string, action: (data: unknown) => Promise<object>) {
    socket.on(event, async (data: unknown, ack: unknown) => {
      if (typeof ack !== "function") return;
      if (process.env.VERCEL || process.env.CHAT_LOCAL_ENABLED !== "true")
        return ack(fail("DISABLED", "チャットのローカル設定を確認してください。"));
      if (busy) return ack(fail("BUSY", "処理中です。"));
      busy = true;
      try { ack(await action(data)); }
      catch {
        console.warn("[chat]", event, "DB_FAILED");
        remove(socket);
        ack(unavailable);
      } finally { busy = false; }
    });
  }
  handle("room:join", async data => {
    if ((data as {roomId?:unknown} | null)?.roomId !== room)
      return fail("INVALID_ROOM", "ルームを確認してください。");
    const id = members.get(socket)?.id ?? randomUUID();
    const cursor = await reserve(id);
    if (cursor === null) {
      remove(socket);
      return fail("ROOM_FULL", "満席です。空席ができたら再入室してください。");
    }
    if (!socket.connected) { await release(id); return lost; }
    members.set(socket,{id,cursor});
    return {ok:true, roomId:room};
  });
  handle("chat:history", async () => {
    const m = members.get(socket);
    if (!m) return lost;
    const items = await history(m.id);
    if (!items || members.get(socket) !== m) { remove(socket); return lost; }
    return {ok:true,items};
  });
  handle("chat:send", async data => {
    const m = members.get(socket);
    if (!m) return lost;
    const input = parsePost(data);
    if (!input) return fail("INVALID_INPUT", "名前は1〜20文字、本文は1〜500文字です。");
    const saved = await post(m.id,input.name,input.comment);
    if (!saved) { remove(socket); return lost; }
    void refresh();
    return {ok:true,id:saved.id};
  });
}
