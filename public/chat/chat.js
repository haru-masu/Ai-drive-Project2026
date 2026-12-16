(() => {
  const el = id => document.getElementById(id);
  const status = text => { el("chat-status").textContent = text; };
  if (!window.io) return status("通信機能を読み込めませんでした。");
  const socket = window.io({ transports: ["websocket"], autoConnect: false });
  const messages = new Map();
  let version = 0, ready = false, sending = false;
  function render() {
    const list = el("messages");
    const rows = [...messages.values()].sort((a,b) =>
      a.createdAt.localeCompare(b.createdAt) || Number(BigInt(a.id) - BigInt(b.id)));
    list.replaceChildren();
    for (const old of rows.slice(0,-20)) messages.delete(old.id);
    if (!rows.length) list.textContent = "投稿はまだありません。";
    for (const row of rows.slice(-20)) {
      const li = document.createElement("li");
      const header = document.createElement("div");
      const name = document.createElement("strong");
      const time = document.createElement("time");
      const body = document.createElement("p");
      name.textContent = row.name;
      time.textContent = new Date(row.createdAt).toLocaleString("ja-JP");
      body.textContent = row.comment;
      header.append(name,time);
      li.append(header,body);
      list.append(li);
    }
    list.scrollTop = list.scrollHeight;
  }
  function reset() {
    version++;
    ready = sending = false;
    el("send").disabled = el("reload").disabled = true;
    el("comment").readOnly = false;
    messages.clear();
    el("messages").replaceChildren();
  }
  const request = (event, data) => socket.timeout(10000).emitWithAck(event, data);
  async function join() {
    if (!socket.connected) return;
    reset();
    const current = version;
    status("入室中です。");
    try {
      const result = await request("room:join", {roomId:"main"});
      if (current !== version) return;
      if (!result.ok) return status(result.message);
      const reply = await request("chat:history", {});
      if (current !== version) return;
      if (!reply.ok) return status(reply.message);
      for (const msg of reply.items) messages.set(msg.id,msg);
      ready = true;
      render();
      status("入室済み");
      el("send").disabled = false;
    } catch {
      if (current === version) status("応答がありません。再入室してください。");
    } finally {
      if (current === version) el("reload").disabled = false;
    }
  }
  function loseRoom(reply) {
    reset();
    status(reply.message);
    el("reload").disabled = !socket.connected;
  }
  socket.on("room:lost", loseRoom);
  socket.on("connect", join);
  socket.on("chat:new", msg => {
    messages.set(msg.id,msg);
    if (ready) render();
  });
  socket.on("disconnect", () => {
    reset();
    status("切断されました。再接続後に履歴を確認してください。");
  });
  socket.on("connect_error", () => status("接続できません。サーバーを確認してください。"));
  el("reload").onclick = join;
  el("chat").onsubmit = async event => {
    event.preventDefault();
    if (!ready || sending || !socket.connected) return;
    const name = el("name").value.trim(), comment = el("comment").value.trim();
    if (!name || [...name].length > 20 || !comment || [...comment].length > 500)
      return status("名前は1〜20文字、本文は1〜500文字です。");
    const current = version;
    sending = el("send").disabled = el("reload").disabled = el("comment").readOnly = true;
    status("送信中です。");
    try {
      const reply = await request("chat:send", {name,comment});
      if (current !== version) return;
      if (["NOT_JOINED", "DB_FAILED"].includes(reply.code)) return loseRoom(reply);
      if (reply.ok) el("comment").value = "";
      status(reply.ok ? "送信しました。" : reply.message);
    } catch {
      if (current === version) status("送信結果が不明です。再送前に履歴を更新してください。");
    } finally {
      if (current === version)
        sending = el("send").disabled = el("reload").disabled = el("comment").readOnly = false;
    }
  };
  socket.connect();
})();
