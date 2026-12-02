\## V2 会話APIのローカル動作確認（2026-11-25）



対象ブランチ：feature/ai-app-v2  

対象環境：ローカルのExpress、Neon、実Gemini



| テストID | 操作 | 期待結果 | 実測 | 判定 |

| --- | --- | --- | --- | --- |

| API-01 | 会話作成前に一覧を取得 | 200、空の一覧 | 200、items: \[] | 合格 |

| API-02 | 「授業」「趣味」を作成し、一覧と各履歴を取得 | 作成は201。別々のIDが付き、初期履歴は空 | 授業はID 1、趣味はID 2。一覧は2→1の順。両履歴とも200・0件 | 合格 |

| API-03 | 履歴GETの会話IDに abc、999999 を指定 | 不正なIDは400、存在しないIDは404 | 400 INVALID\_INPUT、404 NOT\_FOUND | 合格 |

| T-V2-01 | 「授業」で合言葉を伝え、次の質問で尋ねる | 合言葉を再現し、2往復が順に保存される | 両方201。往復ID 1は「了解」、往復ID 2は「青いペンギン42」。履歴も同じ順 | 合格 |

| T-V2-02 | 「趣味」の初回に合言葉を尋ね、両会話の履歴を取得 | 「授業」の合言葉が回答に現れず、履歴も分かれる | 201、往復ID 3の回答は「未設定」。「授業」は2往復、「趣味」は1往復 | 合格 |



Geminiに渡した contents の配列そのものは、今回の実測では未確認。


## Vercel Previewでの停止確認（2026-12-02）

対象コミット：`9326542`
設定：PreviewのProject・Sharedともに `AI_V2_DEMO_ENABLED` は未設定。

| 操作 | 期待結果 | 実測 | 判定 |
| --- | --- | --- | --- |
| `GET /api/ai/v2/conversations` で会話一覧を取得 | HTTP 503、`DEMO_DISABLED` | HTTP 503、`DEMO_DISABLED`、「AI V2は現在停止しています。」 | 合格 |
| `POST /api/ai/v2/conversations` で会話作成 | HTTP 503、`DEMO_DISABLED` | HTTP 503、`DEMO_DISABLED` | 合格 |
| `POST /api/ai/v2/conversations/1/turns` で質問送信 | HTTP 503、`DEMO_DISABLED` | HTTP 503、`DEMO_DISABLED` | 合格 |
| 両POSTの前後でNeonの件数を比較 | 会話数・往復数ともに増えない | 会話数 3→3、往復数 4→4 | 合格 |

## V2追加後の既存機能確認（2026-12-02）

| 対象 | 操作 | 実測 | 判定 |
| --- | --- | --- | --- |
| V1の保存済み履歴（REQ-V2-07） | ローカルで `GET /api/ai/history` を実行し、ID 2を確認 | 11月25日に保存した質問「日本の首都はどこですか？一文で答えてください。」と回答「日本の首都は東京です。」を取得 | 合格 |
| TOP画面（REQ-V2-07） | ブラウザで `http://localhost:3000/` を開く | 見出し「My Express Site」、説明文、「クリック」ボタンが表示された | 合格 |
| TODO一覧API（REQ-V2-07） | `GET /api/v1/todos` を実行 | HTTP 200。ID 3「kfi7f」を取得し、`isCompleted` は `true` | 合格 |
| TODO画面（REQ-V2-07） | ブラウザで `/todo` を開く | 「kfi7f」が完了済みで表示され、TODO一覧APIの結果と一致した | 合格 |
