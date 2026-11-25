# AI質問アプリ テスト結果

## TASK-01：共通準備とデモ停止

- 実施日：2026-11-11
- 対象ブランチ：feature/ai-app
- 対象環境：Local
- 確認者：本人
- 対象：TASK-01実装後の作業ツリー

| ID     | 対応REQ | 対応DES  | 条件・操作                        | 期待結果                                    | 実測結果       | 判定 |
| ------ | ------- | -------- | --------------------------------- | ------------------------------------------- | -------------- | ---- |
| PRE-01 | N010    | 001      | npm run build                     | ビルド成功                                  | エラーなく終了 | 合格 |
| PRE-02 | F011    | 003      | falseで質問・履歴APIへアクセス    | 両方503／DEMO_DISABLED                      | 期待どおり     | 合格 |
| PRE-03 | F011    | 003      | 未設定で質問・履歴APIへアクセス   | 両方503／DEMO_DISABLED                      | 期待どおり     | 合格 |
| PRE-04 | F011    | 003      | trueで仮の質問・履歴APIへアクセス | 両方501／NOT_IMPLEMENTED                    | 期待どおり     | 合格 |
| PRE-05 | N005    | 001、007 | trueで不正JSONをPOST              | 400／INVALID_JSON                           | 期待どおり     | 合格 |
| PRE-06 | N005    | 001、007 | trueで16KiB超のJSONをPOST         | 413／PAYLOAD_TOO_LARGE                      | 期待どおり     | 合格 |
| PRE-07 | N004    | 007、014 | APIのエラー応答を確認             | 固定コード・案内・requestIdあり             | 期待どおり     | 合格 |
| PRE-08 | N009    | 001      | AI停止中に既存機能を操作          | TOP・TODOのCRUD・商品一覧・DB接続確認が動作 | すべて成功     | 合格 |

REQはREQ-AI-を、DESはDES-AI-を省略した表記。

## 未実施

- 履歴取得・DB保存
- 模擬回答による保存確認
- 実Gemini API接続
- AI画面・非同期送信
- AI配下の未定義APIに対する404確認
- ログ内容の確認
- AI機能追加後のPreview・Production確認

501は開発途中の仮応答であり、完成時の成功応答ではない。

## TASK-02 履歴APIのローカル動作確認（2026-11-18）

対象は `GET /api/ai/history`。

| 条件 | 実際の結果 | 判定 |
| --- | --- | --- |
| `AI_DEMO_ENABLED=true`、履歴0件 | HTTP 200、`{"success":true,"items":[]}` | 合格 |
| `AI_DEMO_ENABLED=false` | HTTP 503、`success: false`、`error.code: DEMO_DISABLED` | 合格 |

履歴がある場合の項目・並び順・最大20件の制限と、DB障害時の応答は未検証。

## TASK-03 模擬回答による保存確認（2026-11-18）

対象環境はローカル。`AI_DEMO_ENABLED=true` で固定の模擬回答を使用した。

| 確認項目 | 実際の結果 | 判定 |
| --- | --- | --- |
| TypeScriptビルド | `npm run build` がエラーなしで完了 | 合格 |
| 正常な質問を送信 | `POST /api/ai/ask` が HTTP 201 を返し、`item` に `id: 1`、前後の空白を除いた質問文、模擬回答、作成日時が入った | 合格 |
| 保存した内容を取得 | `GET /api/ai/history` が HTTP 200 を返し、`id: 1` の質問文・回答文・作成日時が送信時の応答と一致した | 合格 |
| 空白だけの質問を送信 | HTTP 400（`INVALID_INPUT`）が返り、履歴は `id: 1` の1件のままだった | 合格 |
| DB保存失敗時の応答 | `\u0000` を含む質問で HTTP 500（`DB_FAILED`）と `success: false` が返り、履歴は `id: 1` の1件のままだった | 合格 |

模擬回答は `src/apps/ai/aiService.ts` の `generateMockAiResponse` が返す。実Geminiへの切り替え箇所は `src/apps/ai/aiController.ts` の `askAi` 内にある呼び出し。実Geminiとの通信は次の工程で確認する。

## TASK-04 実Gemini接続と履歴保存（2026-11-25）

- 確認環境：ローカル（Express経由）
- 使用モデル：`gemini-3.5-flash-lite`
- 質問：「日本の首都はどこですか？一文で答えてください。」
- `POST /api/ai/ask` の結果：HTTP 201、ID 2、回答「日本の首都は東京です。」
- `GET /api/ai/history` の結果：ID 2の質問文・回答文がPOST時の内容と一致（True）。
- 判定：合格