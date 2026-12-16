# リアルタイムチャット実装手順書

[要件](02_requirements.md)・[設計](03_design.md) ｜ 番号は各文書の REQ-CHAT-、DES-CHAT- に対応。
PowerShellはリポジトリ直下で実行する。工程ごとに npm run build、git diff --check と実機確認を行い、実測・未確認を分けて06_test_results.mdに記録する。以下の期待結果は試験結果ではない。

## A　画面と接続（REQ 001・011、DES 001〜003）

- 変更前にTOP・商品・TODO・AIの表示を確認し、mainから feature/chat-v1 を作成する。作成済みなら git status で確認する。
- npm install socket.io@4.8.4 で package.json と package-lock.json を更新。npm ls socket.io で確認する。
- index.ts は createServer(app) にSocket.IOを取り付け、server.listen だけで起動する。src/apps/chat/chatRouter.ts は /chat を静的配信より先に処理し、chatController.ts は画面と接続・切断ログを担当する。
- views/index.ejs から views/chat/index.ejs の画面へ移動する。public/chat/chat.js は接続状態を表示する。この工程で参加資格や投稿機能は付与しない。
- npm run dev で起動。http://localhost:3000/chat を開き、開発者ツールのNetworkでWSを選択し再読み込みする。socket.ioの101、接続済み（未入室）、Consoleとサーバーの接続ID一致を確認。タブを閉じて切断ログを確認する。
- 起動失敗は旧サーバーとPORTを確認。画面が出ない場合は /chat の転送有無、/chat/chat.js と /socket.io/socket.io.js の200を確認する。

## B　投稿の保存と履歴取得（REQ 002・003、DES 004）

- 検証専用NeonのブランチとDBを確認する。db.ts のpoolとサーバー側の DATABASE_URL を再利用する。秘密値を画面・Git・報告書に載せない。
- Neon SQL Editorで sql/chat/050_create_chat_messages.sql を適用し、chat_rooms、chat_seats、chat_messagesとmain室を確認。src/apps/chat/chatModel.ts に保存と取得を追加する。
- 検証用に作成する scripts/chat/check-model.ts を npx tsx scripts/chat/check-model.ts で実行。専用室に21件を保存し、最新20件が2〜21の順で別室の投稿が混ざらないことを確認する。既存データを削除しない。
- 件数違いは接続先、room_id、時刻とIDの降順選択・昇順表示を順に確認する。

## C　同室への配信（REQ 001・002・008・010、DES 003〜005・008）

- views/chat/index.ejs と public/chat/chat.js にフォームを追加。chatController.ts から同ディレクトリの chatService.ts に入室・送信を委譲する。仮の単一プロセス検証に限定する。
- 入室と型・trim後の長さをサーバーで確認。保存の確定後に送信者を含む同室だけへ chat:new を配信。ackでは描画せず、IDで重複を除く。EJSはエスケープ出力、JSはtextContentを使用する。
- npm run dev で2タブから交互に送信し、各画面に1件ずつ、検証DBに1行ずつ増えることを確認。重複時はリスナーとack、欠落時は保存結果と参加先を調べる。

## D　定員と復帰（REQ 003・004・006〜010、DES 003〜006・008）

- chatService.ts、chatModel.ts、chatController.ts、chatRouter.ts、public/chat/chat.js、views/chat/index.ejsを更新。席確保後のみ履歴と投稿を許可。切断時に解放し、再接続時は再入室後に履歴を取得する。/api/chat/health と失敗時の固定案内を追加する。
- npm run dev で6タブを開く。6人目の閲覧・投稿を拒否し、1人退室後に手動再試行で復帰できることを確認する。切断中の送信停止、履歴と新着の重複排除も確認する。
- 入室異常は席の期限と参加IDを調べる。DB障害では保存成功前の配信を禁止し、入力を保持する。応答不明の投稿は自動再送しない。

## E　複数台と回帰確認（REQ 005〜007・011、DES 006〜008）

- chatModel.ts と chatService.ts で部屋行のロック、期限付きの席、共有DBからの差分取得を実装・検証する。障害時は新規許可を止める。
- npm run build 後、同じ検証DBを使い、別々のPowerShellで $env:PORT='3000'; npm start と $env:PORT='3001'; npm start を実行する。終了時は各ターミナルを閉じる。
- 2ポート間の相互配信、4席使用中の同時2要求で成功1件、プロセス停止後の期限切れ席回収を確認。各プロセスの接続先、ロック範囲、処理済みIDを切り分ける。
- TOP・商品・TODO・AI両画面・DB確認・404・エラー処理を比較する。公開先で長時間接続と同期処理が成立するかは別に検証する。
