import type { RequestHandler } from "express";
import type { Socket } from "socket.io";

export const showChat: RequestHandler = (_req, res) => {
  res.render("chat/index", { title: "リアルタイムチャット" });
};

export function registerChatConnection(socket: Socket): void {
  console.log("[chat] connected", socket.id);
  socket.on("disconnect", (reason) => {
    console.log("[chat] disconnected", socket.id, reason);
  });
}
