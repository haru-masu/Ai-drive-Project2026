(() => {
  const status = document.getElementById("chat-status");
  if (typeof window.io !== "function") {
    status.textContent = "通信機能を読み込めませんでした。再読み込みしてください。";
    return;
  }
  const socket = window.io({ transports: ["websocket"], autoConnect: false });
  socket.on("connect", () => {
    status.textContent = "接続済み（未入室）";
    console.info("[chat] connected", socket.id);
  });
  socket.on("disconnect", () => {
    status.textContent = "接続が切れました。";
  });
  socket.on("connect_error", () => {
    status.textContent = "接続できません。サーバーの起動状態を確認してください。";
  });
  socket.connect();
})();
