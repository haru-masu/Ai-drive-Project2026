"use strict";

const form = document.getElementById("ask-form");
const promptInput = document.getElementById("prompt");
const submitButton = document.getElementById("submit-button");
const loading = document.getElementById("loading");
const message = document.getElementById("message");
const historyElement = document.getElementById("history");

const MAX_HISTORY = 20;
const TIMEOUT_MS = 45000;

let historyItems = [];
let busy = false;

// 操作制限と待機表示
function setBusy(value) {
  busy = value;
  promptInput.disabled = value;
  submitButton.disabled = value;
  loading.hidden = !value;
}

// 案内メッセージ
function showMessage(text) {
  message.textContent = text;
}

// 履歴データの形式確認
function isValidItem(item) {
  return (
    item !== null &&
    typeof item === "object" &&
    Number.isInteger(item.id) &&
    typeof item.prompt === "string" &&
    typeof item.response === "string" &&
    typeof item.createdAt === "string" &&
    Number.isFinite(Date.parse(item.createdAt))
  );
}

// 日時を表示用に変換
function formatDate(value) {
  return new Date(value).toLocaleString("ja-JP");
}

// 履歴を安全に表示
function renderHistory() {
  historyElement.replaceChildren();

  if (historyItems.length === 0) {
    const empty = document.createElement("p");
    empty.textContent = "履歴がありません。";
    historyElement.appendChild(empty);
    return;
  }

  for (const item of historyItems.slice(0, MAX_HISTORY)) {
    const article = document.createElement("article");
    article.className = "history-item";

    const date = document.createElement("p");
    date.className = "history-date";
    date.textContent = formatDate(item.createdAt);

    const questionTitle = document.createElement("strong");
    questionTitle.textContent = "質問";

    const question = document.createElement("p");
    question.textContent = item.prompt;

    const answerTitle = document.createElement("strong");
    answerTitle.textContent = "AIの回答";

    const answer = document.createElement("p");
    answer.textContent = item.response;

    article.append(date, questionTitle, question, answerTitle, answer);

    historyElement.appendChild(article);
  }
}

// 45秒の待機期限付きAPI通信
async function requestJson(url, options = {}) {
  const controller = new AbortController();

  const timer = setTimeout(() => {
    controller.abort();
  }, TIMEOUT_MS);

  try {
    const response = await fetch(url, {
      ...options,
      signal: controller.signal,
      cache: "no-store",
    });

    const data = await response.json();

    return { response, data };
  } finally {
    clearTimeout(timer);
  }
}

// 初期履歴の取得
async function loadHistory() {
  if (busy) {
    return;
  }

  setBusy(true);
  showMessage("");

  try {
    const { response, data } = await requestJson("/api/ai/history");

    if (!response.ok) {
      if (data?.error?.code === "DEMO_DISABLED") {
        throw new Error("DEMO_DISABLED");
      }

      throw new Error("HISTORY_FAILED");
    }

    if (
      data?.success !== true ||
      !Array.isArray(data.items) ||
      !data.items.every(isValidItem)
    ) {
      throw new Error("INVALID_RESPONSE");
    }

    historyItems = data.items
      .sort(
        (a, b) =>
          Date.parse(b.createdAt) - Date.parse(a.createdAt) || b.id - a.id,
      )
      .slice(0, MAX_HISTORY);

    renderHistory();
  } catch (error) {
    historyElement.replaceChildren();

    if (error.message === "DEMO_DISABLED") {
      showMessage("AI機能は現在停止しています。");
    } else {
      showMessage("履歴の取得に失敗しました。再読み込みしてください。");
    }
  } finally {
    setBusy(false);
  }
}


// 質問送信処理
form.addEventListener("submit", async (event) => {
  event.preventDefault();

  if (busy) {
    return;
  }

  const prompt = promptInput.value.trim();
  const length = Array.from(prompt).length;

  // 入力検証
  if (length < 1 || length > 2000) {
    showMessage("質問は1～2000文字で入力してください。");
    return;
  }

  setBusy(true);
  showMessage("");

  try {
    const { response, data } = await requestJson(
      "/api/ai/ask",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ prompt })
      }
    );

    // APIエラーの確認
    if (!response.ok) {
      const code = data?.error?.code;
      throw new Error(code || "REQUEST_FAILED");
    }

    // 成功応答の形式確認
    if (
      response.status !== 201 ||
      data?.success !== true ||
      !isValidItem(data.item)
    ) {
      throw new Error("INVALID_RESPONSE");
    }

    // 保存した履歴を先頭に追加
    historyItems = [
      data.item,
      ...historyItems.filter(
        (item) => item.id !== data.item.id
      )
    ].slice(0, MAX_HISTORY);

    renderHistory();

    // 成功時のみ入力欄を空にする
    promptInput.value = "";

    showMessage("質問と回答を保存しました。");

  } catch (error) {
    switch (error.message) {
      case "DEMO_DISABLED":
        showMessage("AI機能は現在停止しています。");
        break;

      case "INVALID_INPUT":
        showMessage("質問内容を確認してください。");
        break;

      case "INVALID_JSON":
        showMessage("送信データの形式が正しくありません。");
        break;

      case "PAYLOAD_TOO_LARGE":
        showMessage("送信データが大きすぎます。");
        break;

      case "AI_FAILED":
        showMessage("AIの回答を取得できませんでした。");
        break;

      case "DB_FAILED":
        showMessage("質問と回答の保存に失敗しました。");
        break;

      default:
        if (error.name === "AbortError") {
          showMessage(
            "通信がタイムアウトしました。再送前に履歴を確認してください。"
          );
        } else {
          showMessage(
            "通信または応答の確認に失敗しました。再送前に履歴を確認してください。"
          );
        }
        break;
    }

  } finally {
    setBusy(false);
  }
});


// ページ表示時に履歴を取得
loadHistory();
