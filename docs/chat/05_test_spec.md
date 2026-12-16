# 利用者間チャット テスト仕様書

[要件](02_requirements.md)・[設計](03_design.md)・[実装手順](04_implementation.md)・[実測結果](06_test_results.md)

## 前提と再現手順

- 開発ブランチは feature/chat-v1。検証用Neonのchat-dev / neondbを使う。本番DBには試験データを入れない。
- 初回のみ sql/chat/050_create_chat_messages.sql を検証用DBに適用。DATABASE_URL は検証用の値をサーバー側だけに設定し、CHAT_LOCAL_ENABLED=true とする。
- ルートで npm run build 後、同じ検証用DBで PORT=3000 と PORT=3001 の2プロセスを node ./dist/index.js で起動する。Aは http://localhost:3000/chat 、Bは http://localhost:3001/chat 。各タブを独立した1接続と数える。
- 有効席は chat_seats の main 室で expires_at > clock_timestamp() の行数を数える。失効と物理削除を区別する。
- DB障害の再現は破棄できる独立DBでのみ行う。画面はmain室のみ。別室分離はModelで検証する。
- WISH-CHAT-004 は REQ-CHAT-006・007、DES-CHAT-006 を経て TST-CHAT-007〜010 で確認する。その他の要望対応は要件定義書を参照する。

## 検証項目

| テストID | 要件 | 設計 | 前提・データ・操作 | 期待結果 | 確認場所 |
|---|---|---|---|---|---|
| TST-CHAT-001 | REQ-CHAT-001 | DES-CHAT-001、DES-CHAT-002、DES-CHAT-003 | 開発サーバーで /chat を開く | WSの101と通信フレーム、両端の接続ID一致 | Network・ログ |
| TST-CHAT-002 | REQ-CHAT-002 | DES-CHAT-003、DES-CHAT-005 | 同一室の2タブからテストA・Bで交互に投稿しF5 | 双方に各1件、再読込後も表示 | 画面 |
| TST-CHAT-003 | REQ-CHAT-002 | DES-CHAT-004、DES-CHAT-007 | 空の検証室で2接続からhello0、hello1を投稿 | 送信側を含む各参加者に各1件、DB合計2行 | イベント・DB |
| TST-CHAT-004 | REQ-CHAT-003 | DES-CHAT-004 | 検証用DBで npx tsx scripts/chat/check-model.ts を実行 | 初期0件、21件保存後は2〜21の20件を昇順取得。別室投稿なし | PowerShell・DB |
| TST-CHAT-005 | REQ-CHAT-003 | DES-CHAT-005 | 履歴応答を遅延させ取得中に別接続から投稿 | 同一IDの新着が履歴と重なっても1件だけ表示 | 画面・イベント |
| TST-CHAT-006 | REQ-CHAT-005 | DES-CHAT-007 | AとBの別ポートに各1タブで交互に投稿後F5 | 両端に重複なく反映、再読込後も保持 | 画面 |
| TST-CHAT-007 | REQ-CHAT-006、REQ-CHAT-007 | DES-CHAT-006 | 1プロセスで6タブを順に開き1人退室後に再試行 | 6番目は満席、履歴非表示。空席で入室できる | 画面 |
| TST-CHAT-008 | REQ-CHAT-006、REQ-CHAT-007 | DES-CHAT-006、DES-CHAT-007 | A・B交互に6接続し、有効席数を取得。参加者が投稿後に退室、拒否側で再試行 | 5人まで入室。6人目は履歴・新着・投稿不可。空席後に履歴復元 | 画面・DB |
| TST-CHAT-009 | REQ-CHAT-006、REQ-CHAT-007 | DES-CHAT-003、DES-CHAT-006 | 4接続入室後に別プロセスへ2件のroom:joinを並行送信。拒否側で履歴・送信を要求 | 成功1件、満席1件。拒否側は閲覧・投稿・受信不可 | Socket応答 |
| TST-CHAT-010 | REQ-CHAT-004、REQ-CHAT-006 | DES-CHAT-005、DES-CHAT-006 | A・B各1席でAを終了。35秒以上待って有効席数を確認 | Bが継続利用でき、有効席は1人 | 画面・DB |
| TST-CHAT-011 | REQ-CHAT-004 | DES-CHAT-003、DES-CHAT-005 | A停止中にBから自動再接続確認テスト3を投稿。Aを再起動しF5なしで待つ | 切断中送信不可。自動復帰し投稿表示、送信可能、有効席2人 | 画面・DB |
| TST-CHAT-012 | REQ-CHAT-004 | DES-CHAT-005 | 同一タブで切断と自動復帰を3回繰り返し、別タブから新規投稿 | 同一投稿を1回だけ表示 | 画面・イベント |
| TST-CHAT-013 | REQ-CHAT-008 | DES-CHAT-008 | テストAでコメントにスペースだけ入力し送信 | 送信拒否 | 画面 |
| TST-CHAT-014 | REQ-CHAT-008 | DES-CHAT-008 | 半角数字21文字の名前と通常本文で送信 | 送信拒否 | 画面 |
| TST-CHAT-015 | REQ-CHAT-008 | DES-CHAT-008 | 半角数字20文字の名前と通常本文で送信 | 送信成功 | 画面 |
| TST-CHAT-016 | REQ-CHAT-010 | DES-CHAT-008 | テストAで `<b>HTML表示確認</b>` を送信 | 太字にせずタグ込みで表示 | 画面 |
| TST-CHAT-017 | REQ-CHAT-008 | DES-CHAT-008 | 有効な名前で「あ」500文字を送信 | 送信成功 | 画面 |
| TST-CHAT-018 | REQ-CHAT-008 | DES-CHAT-008 | 有効な名前で「あ」501文字を送信 | 送信拒否 | 画面 |
| TST-CHAT-019 | REQ-CHAT-008 | DES-CHAT-003、DES-CHAT-008 | 入室後に名前と本文それぞれの空文字・空白、名前に数値、本文にnull、21文字名、501文字本文を直接送信 | 8件ともINVALID_INPUT、行数不変 | Socket応答・DB |
| TST-CHAT-020 | REQ-CHAT-009 | DES-CHAT-003、DES-CHAT-008 | 使い捨てDBだけで特定のテスト本文を拒否する制約を追加し投稿 | DB_FAILED、保存なし、他接続に配信なし | 応答・DB・受信記録 |
| TST-CHAT-021 | REQ-CHAT-009 | DES-CHAT-003、DES-CHAT-005、DES-CHAT-008 | 使い捨てDBで履歴テーブルを一時的に参照不可にし、履歴取得後に復元して再入室 | DB_FAILED、復旧後に再取得できる | 応答・ログ |
| TST-CHAT-022 | REQ-CHAT-009 | DES-CHAT-005、DES-CHAT-008 | 隔離環境で画面から保存と履歴取得を個別に失敗させる | 固定案内、入力保持、再試行可能、生例外の露出なし | 画面 |
| TST-CHAT-023 | REQ-CHAT-011 | DES-CHAT-001、DES-CHAT-002、DES-CHAT-008 | GET /、/chat、/api/db-check、/missing、停止中のV1履歴とV2会話一覧を取得 | 順に200、200、200、404、503、503。両AIはDEMO_DISABLED | HTTP |
| TST-CHAT-024 | REQ-CHAT-011 | DES-CHAT-001、DES-CHAT-002、DES-CHAT-008 | Chat追加後のTOPから商品、TODO、AI質問、AI対話、Chatへ移動。検証DBでTODOを操作し既存エラー処理も比較 | 全リンクと既存機能が動作し、未定義URLとエラー形式も維持 | ブラウザ・HTTP |
| TST-CHAT-025 | REQ-CHAT-010 | DES-CHAT-008 | 名前と本文にタグ風文字列を入れ、相手側と再読込後の履歴を確認 | 両欄とも文字列として表示 | 画面 |
