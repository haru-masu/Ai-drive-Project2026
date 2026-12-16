# Ai-drive-Project2026

## 1. プロジェクト概要

Express・TypeScript・Neon PostgreSQLを使用した
Webアプリケーション開発の授業課題です。

同一プロジェクト内で以下の機能を実装しています。

- データベース接続確認
- 商品一覧
- TODOアプリ（V1）
- AI質問アプリ（V1）
- AI対話アプリ（V2）
- 利用者間リアルタイムチャット（Socket.IO、ローカル検証用）

## 2. 使用技術

| 項目           | 使用技術               |
| -------------- | ---------------------- |
| バックエンド   | Node.js、Express       |
| 使用言語       | TypeScript、JavaScript |
| フロントエンド | HTML、CSS、EJS         |
| データベース   | Neon PostgreSQL        |
| AI             | Google Gemini API      |
| AI SDK         | @google/genai 3.5.0    |
| AIモデル       | gemini-3.5-flash-lite  |
| バージョン管理 | Git、GitHub            |
| デプロイ       | Vercel                 |

## 3. ローカルでの起動方法

依存関係をインストールする。

    npm ci

開発サーバーを起動する。

    npm run dev

ブラウザで以下にアクセスする。

    http://localhost:3000/

TypeScriptのビルドを確認する。

    npm run build

ビルド後の起動コマンド：

    npm run start

## 4. 環境変数

プロジェクト直下の.envで環境変数を管理する。

| 環境変数           | 用途                    |
| ------------------ | ----------------------- |
| DATABASE_URL       | Neon PostgreSQLへの接続 |
| GEMINI_API_KEY     | Gemini APIの認証        |
| GEMINI_MODEL       | 使用するAIモデル        |
| AI_DEMO_ENABLED    | AI質問アプリV1の有効化  |
| AI_V2_DEMO_ENABLED | AI対話V2の有効化    |

ローカルでAI機能を確認する場合は、対応する
デモ制御用の環境変数をtrueに設定する。

.env、APIキー、データベース接続文字列は
GitHubへ登録しない。

## 5. 画面一覧

| URL        | 内容           |
| ---------- | -------------- |
| /          | トップページ   |
| /db-sample | 商品一覧       |
| /todo      | TODOアプリ     |
| /ai/       | AI質問アプリV1 |
| /ai/v2/    | AI対話V2   |
| /chat | リアルタイムチャット（ローカル） |

## 6. Neon（PostgreSQL）接続

このプロジェクトでは、NeonのPostgreSQL
データベースを使用しています。

### 接続確認API

GET /api/db-check

データベースへの接続に成功すると、
次のJSONを返します。

    {"status":"ok","database":"connected"}

### 環境変数

データベースの接続情報は、
環境変数DATABASE_URLで管理します。

### SQLファイル

sql/000_check_connection.sqlは、
Neonへの接続先とSQLの実行結果を
確認するためのファイルです。

接続確認SQLはNeonのSQL Editorで実行します。

## 7. 商品一覧機能

Neon（PostgreSQL）のproductsテーブルから
商品情報を取得し、商品名と価格を一覧表示します。

### 商品一覧ページ

/db-sample

### 使用データベース

- Neon PostgreSQL
- テーブル名：products

### 動作確認

- 商品3件の一覧表示に成功
- Neonでノートの価格を200円から250円に変更
- ローカルの商品一覧にも変更が反映されることを確認

## 8. TODOアプリ（V1）

### 主な機能

- TODOの一覧表示
- TODOの新規登録
- 完了・未完了の切り替え
- TODOの削除
- データベースへの保存

### 画面

/todo

### API

| メソッド | URL           | 用途         |
| -------- | ------------- | ------------ |
| GET      | /api/v1/todos | TODO一覧取得 |
| POST     | /api/v1/todos | TODO登録     |

更新・削除の詳細はTODOアプリの設計書を参照する。

### データベース

- テーブル名：todo_tasks
- SQL：sql/todo/020_create_todo_tasks.sql

### 関連資料

- docs/todo/01_requirements.md
- docs/todo/02_design.md
- docs/todo/03_implementation_plan.md
- docs/todo/04_test_results.md

## 9. AI質問アプリ（V1）

### 概要

利用者が入力した質問をExpress経由で
Gemini APIへ送信し、回答を取得する。

質問と回答をNeon PostgreSQLに保存し、
最新20件の履歴を画面に表示する。

### 主な機能

- 質問入力
- Gemini APIによる回答生成
- 非同期通信による質問送信
- 質問と回答の保存
- 最新20件の履歴表示
- 入力内容の検証
- 通信失敗時のエラー表示
- 処理中の重複操作防止
- デモ停止機能
- textContentを用いた安全な描画

### 画面

/ai/

### API

| メソッド | URL             | 用途               |
| -------- | --------------- | ------------------ |
| GET      | /api/ai/history | 最新20件の履歴取得 |
| POST     | /api/ai/ask     | 質問送信・回答保存 |

### データベース

- テーブル名：ai_qa_logs
- SQL：sql/ai/030_create_ai_qa_logs.sql

### 入力・表示制限

- 質問：trim後1〜2000 Unicodeコードポイント
- 履歴取得：最大20件
- JSON本文：16KiB
- AI通信待機期限：30秒に設定
- ブラウザ通信待機期限：45秒
- AI出力予算：1024トークン
- SDK試行回数：1回に設定

通信失敗時の自動再送は行わない。

### 通信経路

ブラウザ
↓
Express API
↓
Gemini API
↓
Express API
↓
Neon PostgreSQLへ保存
↓
ブラウザへ結果を返却

ブラウザからGemini APIへ直接通信しない。
APIキーはサーバー側のみで使用する。

### 関連資料

- docs/ai/request.md
- docs/ai/requirements.md
- docs/ai/spec.md
- docs/ai/tasks.md
- docs/ai/test-results.md

## 10. AI対話アプリ（V2）

### 概要

AI質問アプリV1を拡張し、会話ごとの履歴を
管理しながらAIと継続的に対話できるようにした。

### 主な機能

- 新規会話の作成
- 会話一覧の取得
- 会話の切り替え
- 会話ごとの質問・回答の保存
- 過去の会話を踏まえた回答生成
- 別会話への文脈混入防止
- 再読み込み後の会話再開
- 最新20往復の履歴表示
- デモ停止機能

### 画面

/ai/v2/

### API

| メソッド | URL                                | 用途               |
| -------- | ---------------------------------- | ------------------ |
| GET      | /api/ai/v2/conversations           | 会話一覧取得       |
| POST     | /api/ai/v2/conversations           | 会話作成           |
| GET      | /api/ai/v2/conversations/:id/turns | 会話履歴取得       |
| POST     | /api/ai/v2/conversations/:id/turns | 質問送信・回答保存 |

### 関連資料

- docs/ai/v2/request.md
- docs/ai/v2/requirements.md
- docs/ai/v2/design.md
- docs/ai/v2/implementation-plan.md
- docs/ai/v2/test-results.md

## 11. データベースの管理

SQLファイルはsqlディレクトリに配置する。

SQLの実行前に対象プロジェクト、
ブランチ、データベースを確認する。

既存の商品・TODO・AIのデータを
不用意に削除しない。

履歴上限テストでは架空のデータを一時追加し、
テスト終了後に追加したデータだけを削除した。

## 12. セキュリティと公開条件

- APIキーをブラウザへ公開しない。
- .envをGit管理しない。
- node_modulesをGit管理しない。
- SQLパラメーターを使用する。
- 利用者入力とAI回答をHTMLとして直接解釈しない。
- エラー時に秘密情報や生の例外を公開しない。
- ログに質問本文や回答全文を出力しない。
- 公開環境のAI APIは原則として停止する。

Vercel Productionでは以下の設定を使用する方針とする。

    AI_DEMO_ENABLED=false
    AI_V2_DEMO_ENABLED=false

停止中は対応するAI APIが
HTTP 503（DEMO_DISABLED）を返す。

AI質問アプリV1のPreviewでの実行評価は、
アクセス保護を確認できる場合のみ行う。

AI対話V2は原則としてローカルで評価する。

## 13. 開発状況

2026年12月16日時点

| 機能           | 状況                             |
| -------------- | -------------------------------- |
| Neon接続       | 確認済み                         |
| 商品一覧       | 実装済み                         |
| TODOアプリV1   | 完成・main統合済み               |
| AI質問アプリV1 | main統合・本番主要動作確認済み   |
| AI対話V2   | main統合・本番停止確認済み |

### AI質問アプリV1

Gemini APIによる回答生成、DB保存、
最新20件の履歴表示、入力検証、
重複送信防止、通信失敗時の復帰を確認した。

Production環境ではAI APIの停止を確認した。

### AI対話V2

会話作成、会話一覧、会話切り替え、
会話履歴の保存、文脈の維持、
会話ごとの履歴分離、最新20往復の表示を確認した。

2026年12月16日にmainの変更をV2ブランチへ
取り込み、競合を解決した。

### 統合後のローカル動作確認

| 確認項目                   | 結果 |
| -------------------------- | ---- |
| TypeScriptビルド           | 合格 |
| JavaScript構文確認         | 合格 |
| TOPページ表示              | 合格 |
| TODO登録・完了・削除       | 合格 |
| TODOデータ保持             | 合格 |
| AI回答生成・履歴保存       | 合格 |
| AI空白入力対策             | 合格 |
| AI対話V2会話作成               | 合格 |
| AI対話V2文脈維持               | 合格 |
| AI対話V2再読み込み後の会話継続 | 合格 |

### テスト結果

- docs/todo/04_test_results.md
- docs/ai/test-results.md
- docs/ai/v2/test-results.md

## 14. 公開環境と検証範囲

[本番サイト](https://ai-drive-project2026-weld.vercel.app/)で、2026年12月16日にPR #5統合後の動作を確認した。
DB接続確認とTODO一覧はHTTP 200、V1の2操作とV2の4操作はHTTP 503（DEMO_DISABLED）で、8件とも期待値に一致した。
AIの回答生成と会話継続はローカルで検証した。本番ではAIを停止している。

[商品一覧](https://ai-drive-project2026-weld.vercel.app/db-sample) / [TODO](https://ai-drive-project2026-weld.vercel.app/todo) / [AI質問](https://ai-drive-project2026-weld.vercel.app/ai/) / [AI対話V2](https://ai-drive-project2026-weld.vercel.app/ai/v2/)

詳細は [V1の検証記録](docs/ai/test-results.md) と [V2の検証記録](docs/ai/v2/test-results.md) を参照。

## 15. 利用者間リアルタイムチャット

/chat では利用者同士が投稿を交換する。AIとの会話は /ai/v2/ で行う。
メインルームの定員は全サーバー合計で5接続。入室時と再接続時に最新20件を古い順に表示する。

### ローカル検証

1. DATABASE_URL を検証用Neonブランチ chat-dev に設定する。接続文字列はGitに登録しない。
2. 未初期化の検証DBのみ、sql/chat/050_create_chat_messages.sql を一度実行する。
3. プロジェクト直下で npm ci と npm run build を順に実行する。
4. PowerShellで以下を実行し、http://localhost:3000/chat を開く。

```powershell
$env:CHAT_LOCAL_ENABLED = "true"
$env:PORT = "3000"
npm start
```

複数台の検証では別のPowerShellにも同じ検証用DATABASE_URLとCHAT_LOCAL_ENABLEDを設定し、
PORTを3001にして起動する。Vercel環境ではチャットの入室を許可しない。

[要件定義](docs/chat/02_requirements.md) ・ [設計](docs/chat/03_design.md) ・ [テスト仕様](docs/chat/05_test_spec.md) ・ [検証結果](docs/chat/06_test_results.md)
