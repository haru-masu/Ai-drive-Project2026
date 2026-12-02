const api = "/api/ai/v2/conversations";
const select = document.getElementById("conversation");
const heading = document.getElementById("history-heading");
const statusText = document.getElementById("status");
const historyList = document.getElementById("history");

let historyRequest = 0;

async function fetchItems(url) {
  const response = await fetch(url);
  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error?.message || "取得に失敗しました。");
  }

  return data.items;
}

async function loadConversations() {
  statusText.textContent = "会話を読み込み中です。";

  try {
    const items = await fetchItems(api);

    for (const item of items) {
      select.add(new Option(item.title, String(item.id)));
    }

    select.disabled = items.length === 0;
    statusText.textContent = items.length
      ? "会話を選んでください。"
      : "まだ会話がありません。";
  } catch (error) {
    statusText.textContent = error.message;
  }
}

async function loadHistory() {
  const request = ++historyRequest;
  const id = select.value;

  historyList.replaceChildren();
  heading.textContent = id
    ? `${select.selectedOptions[0].textContent}の履歴`
    : "会話履歴";
  statusText.textContent = id ? "履歴を読み込み中です。" : "";

  if (!id) return;

  try {
    const turns = await fetchItems(`${api}/${id}/turns`);

    // 素早く切り替えても、前の会話の応答で画面を上書きしない。
    if (request !== historyRequest) return;

    for (const turn of turns) {
      const row = document.createElement("li");
      const question = document.createElement("p");
      const answer = document.createElement("p");
      question.textContent = `質問：${turn.prompt}`;
      answer.textContent = `回答：${turn.response}`;
      row.append(question, answer);
      historyList.append(row);
    }

    statusText.textContent = turns.length
      ? `履歴を${turns.length}往復表示しています。`
      : "まだ質問はありません。";
  } catch (error) {
    if (request === historyRequest) {
      statusText.textContent = error.message;
    }
  }
}

const createForm = document.getElementById("create-form");
const titleInput = document.getElementById("title");
const createButton = document.getElementById("create-button");
const askForm = document.getElementById("ask-form");
const promptInput = document.getElementById("prompt");
const askButton = document.getElementById("ask-button");

let busy = false;

function updateControls() {
  createButton.disabled = busy;
  titleInput.disabled = busy;
  select.disabled = busy || select.options.length <= 1;
  promptInput.disabled = busy || !select.value;
  askButton.disabled = busy || !select.value;
}

async function postItem(url, body) {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error?.message || "送信に失敗しました。");
  }

  return data.item;
}

createForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (busy) return;

  const title = titleInput.value.trim();
  if (!title || Array.from(title).length > 50) {
    statusText.textContent = "会話名は1〜50文字で入力してください。";
    return;
  }

  busy = true;
  ++historyRequest;
  updateControls();
  statusText.textContent = "会話を作成中です。";

  try {
    const item = await postItem(api, { title });
    // 新しい会話を、案内用の選択肢のすぐ後ろに追加する。
    select.add(new Option(item.title, String(item.id)), 1);
    select.value = String(item.id);
    titleInput.value = "";
    promptInput.value = "";
    await loadHistory();
  } catch (error) {
    statusText.textContent = error.message;
  } finally {
    busy = false;
    updateControls();
  }
});

askForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (busy || !select.value) return;

  const prompt = promptInput.value.trim();
  if (!prompt || Array.from(prompt).length > 2000) {
    statusText.textContent = "質問は1〜2,000文字で入力してください。";
    return;
  }

  const id = select.value;
  busy = true;
  ++historyRequest;
  updateControls();
  statusText.textContent = "回答を待っています。";

  try {
    await postItem(`${api}/${id}/turns`, { prompt });
    // 保存が成功してから入力を消し、DBの履歴を表示し直す。
    promptInput.value = "";
    await loadHistory();
  } catch (error) {
    statusText.textContent = error.message;
  } finally {
    busy = false;
    updateControls();
  }
});

select.addEventListener("change", () => {
  promptInput.value = "";
  updateControls();
  loadHistory();
});

async function initialize() {
  busy = true;
  updateControls();
  try {
    await loadConversations();
  } finally {
    busy = false;
    updateControls();
  }
}

initialize();