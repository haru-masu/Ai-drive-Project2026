# 利用者間リアルタイムチャット 設計書

2026-12-16 ｜ 設計案 ｜ [要望書](01_request.md)・[要件定義書](02_requirements.md)

## DES-CHAT-001　構成と起動（REQ-CHAT-001、REQ-CHAT-011）

既存のTODOと同様に、HTTPの経路と画面処理を分ける。チャットの業務処理とSQLも分離する。

| パス | 責務 |
|---|---|
| index.ts | ExpressをNodeのHTTPサーバーに渡し、同じサーバーにSocket.IOを接続。app.listenを置き換え、listenは1回だけ実行する |
| src/apps/chat/chatRouter.ts | 画面とチャット用HTTP経路の登録 |
| src/apps/chat/chatController.ts | EJS描画、Socketイベントの受付、引数確認と応答 |
| src/apps/chat/chatService.ts | 入退室、参加資格、入力検証、保存後の通知、同期処理 |
| src/apps/chat/chatModel.ts | db.tsのpoolを利用し、席と投稿のトランザクションを管理 |
| views/index.ejs | /ai/v2/ を「AI対話（V2）」とし、/chat への「リアルタイムチャット」を追加 |
| views/chat/index.ejs | 接続状態、満席案内、参加・再試行、名前、本文、送信ボタン、履歴一覧 |
| public/chat/chat.js | イベント登録、画面状態、履歴と新着の統合、再入室 |
| sql/chat/050_create_chat_messages.sql | チャット専用テーブルと索引。既存AIの040と区別するため050を提案 |

開発は npm run dev、型検査は npm run build。ポートは標準3000、2台テスト用にPORTで変更可能とする。

## DES-CHAT-002　HTTPと登録順（REQ-CHAT-001、REQ-CHAT-007、REQ-CHAT-011）

既存の /api/ai/v2 → /api/ai → 共通パーサー → publicの静的配信 → 既存ルートの順序を維持する。
チャットルーターは既存ルートの後、404と最終エラー処理の前に置く。public/chat/index.html は置かない。
public/chat ディレクトリがあると静的配信が /chat を /chat/ に転送し得るため、GET /chat と /chat/ の画面ルートだけは静的配信より前に登録する。

| メソッド・パス | 利用条件 | 正常時 | 失敗時 |
|---|---|---|---|
| GET /chat、/chat/ | 未入室でも可 | 200、投稿を含まないEJS画面 | 描画失敗は500 |
| GET /chat/chat.js | 公開 | 200、ブラウザJS | 未配置は404 |
| GET /socket.io/socket.io.js | 公開、Socket.IOが配信 | 200、クライアントJS | 読込失敗は接続不可を表示 |
| GET /api/chat/health | 公開、履歴や人数を含めない | 200、チャット用DBの疎通成功 | 503、利用不可 |
| その他の /api/chat/* | 未定義 | 該当なし | 404 |

履歴と投稿は入室済みSocket限定。HTTP経由の履歴APIは作らない。画面URLを開いても参加枠は得られない。
Socket.IOは /socket.io/ を使用し、初期案ではWebSocketに限定する。接続できない環境ではエラー案内を出す。

## DES-CHAT-003　イベント契約（REQ-CHAT-001、REQ-CHAT-002、REQ-CHAT-004、REQ-CHAT-007、REQ-CHAT-009）

Cはブラウザ、Sはサーバー。成功ackは ok=true と表の戻り値、失敗は ok=false、code、利用者向けmessage。
Messageは id（10進文字列）、roomId、name、comment、createdAt（UTC日時文字列）。参加識別子はサーバー内で生成し、クライアント申告を信用しない。

| イベント | 方向・入力 | 成功ackまたは動作 | 失敗時 |
|---|---|---|---|
| connect | C側で接続を検知 | 入室要求を送る。接続だけでは閲覧不可 | connect_errorで送信停止 |
| room:join | C→S、{roomId} | {roomId}、席確保後に参加状態へ | ROOM_FULL、INVALID_ROOM、DB_FAILED |
| chat:history | C→S、{} | {items: Message[]} | NOT_JOINED、DB_FAILED。再取得を表示 |
| chat:send | C→S、{name,comment} | 保存後に{id}。ackでは画面へ追加しない | INVALID_INPUT、NOT_JOINED、DB_FAILED |
| chat:new | S→C、Message | ackなし。送信者も同じ処理で表示 | 重複IDは統合 |
| room:lost | S→C、{code,message} | ackなし。履歴を隠し再入室を求める | 接続断でも同じ状態に戻す |
| disconnect | 双方で検知、理由 | ackなし。送信停止、席の解放 | 解放失敗は期限切れで回収 |

応答待ちは暫定10秒。送信中は再押下を止める。応答が不明なら入力を保持し、履歴を再取得してから再送を判断する。自動再送しない。

## DES-CHAT-004　データ（REQ-CHAT-002、REQ-CHAT-003、REQ-CHAT-006、REQ-CHAT-008）

検証用Neonに以下を新設する。全列NOT NULL。値は位置パラメーターで渡す。日時の比較精度はミリ秒で統一する。

| テーブル | 列と制約 |
|---|---|
| chat_rooms | room_id text PRIMARY KEY。許可する部屋だけを事前登録。初期値はmain |
| chat_seats | room_id text REFERENCES chat_rooms、slot smallint CHECK 1〜5、participant_id uuid UNIQUE、expires_at timestamptz。主キー(room_id,slot) |
| chat_messages | id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY、room_id text REFERENCES chat_rooms、name text、comment text、created_at timestamptz(3) DEFAULT clock_timestamp()。名前と本文は空白除去後の長さをCHECKで1〜20、1〜500に制限する案 |

履歴索引は (room_id,created_at DESC,id DESC)、同期索引は (room_id,id)。
保存は部屋・名前・本文を $1〜$3 でINSERTし、RETURNINGで確定値を取得する。
履歴は room_id=$1 で絞り、created_at DESC,id DESC の先頭20行を副問い合わせで選択し、
外側で created_at ASC,id ASC に並べる。クライアントでも同順にし、同時刻はIDをBigIntで比較する。

## DES-CHAT-005　表示と再接続（REQ-CHAT-002、REQ-CHAT-003、REQ-CHAT-004、REQ-CHAT-007）

1. 初期状態では送信不可。イベントリスナーは初期化時に1回だけ登録し、connect内では再登録しない。
2. 入室成功後に履歴を要求する。取得中の新着は保留し、履歴とIDで統合して古い順に描画する。0件なら空の案内を出す。
3. 投稿は資格確認、入力検証、再度の席確認と保存、コミット、同室への通知の順。送信者にも通知する。保存失敗時は配信しない。
4. 切断時は表示を消し、保留中の受信データを破棄する。接続世代を更新し、古いackを無視する。
5. 自動再接続後は再入室し、許可後に最新20件を再取得する。満席なら履歴を表示せず、空席確認用の再試行ボタンを出す。

## DES-CHAT-006　全台合計5席の管理（REQ-CHAT-005、REQ-CHAT-006、REQ-CHAT-007）

1台でも複数台でも共有DBを席の正本とする。各プロセス内の接続表は通知先の選択にだけ使う。

- pool.connectで取得した同じ接続でBEGINし、対象のchat_rooms行をSELECT FOR UPDATEする。未登録の部屋は拒否する。
- DB時刻で期限切れの席を削除する。同じ参加IDの再要求は既存席を返し、別室への二重入室は拒否する。空き番号がなければ満席を返す。
- 空き席を1つ確保してCOMMIT後に入室成功を返す。4席使用中に2台が競合すると、後続は先行の確定後に5席使用中と判定する。主キーとslot制約でも6席目を防ぐ。
- 切断時は参加IDを指定して解放し、再接続後の新しい席を誤って消さない。入室処理中に切断した場合も確保済みの席を解放する。
- 10秒ごとに期限内の自分の席だけを更新し、DB時刻から30秒間有効とする案。更新0件なら資格を失い、再入室が必要。異常終了時は次の入室処理で期限切れの席を回収する。
- 投稿と履歴取得も同じ部屋行をロックし、有効な参加IDを確認して実行する。配信時も有効な席の参加IDに対応する同室ソケットに限定する。失効した接続へ一括配信しない。
- DB障害時にローカル人数で許可しない。入室・閲覧・投稿・配信を停止し、例外時はROLLBACK、最後に接続を返却する。

## DES-CHAT-007　投稿の同期（REQ-CHAT-002、REQ-CHAT-005、REQ-CHAT-006）

共有DBの差分取得方式を採用する。各台は参加者のいる部屋ごとに最終処理IDを持ち、約2秒ごとに未処理の投稿をID昇順で読み、ローカルの有資格者に通知する。
保存元はコミット直後にも同じ取得処理を起動する。部屋単位で処理を直列化し、IDの飛び越しを防ぐ。
全投稿は部屋ロック取得後に採番する。同期開始時は参加前に現在の最大IDを基準とし、参加者ごとの初期履歴は別途取得する。
新規参加前の投稿を新着として再生しないよう、入室時の最大ID以下は当該参加者への新着対象から除く。
失敗時は処理済みIDを進めない。再取得で重複しても画面側でIDを統合する。

検証は同じ検証用DBを使うポート3000と3001の別プロセスにブラウザを接続する。
相互配信、4人から同時に2人が入室したとき成功1人・拒否1人、拒否側の閲覧不可、片方の異常終了後の席回収を記録する。
単一プロセスの複数タブだけでは複数台試験の合格としない。

## DES-CHAT-008　入力検証と例外処理（REQ-CHAT-008、REQ-CHAT-009、REQ-CHAT-010、REQ-CHAT-011）

サーバーで型確認後にtrimし、Unicodeコードポイントで長さを検証する。上限ちょうどは受理し、空文字・空白のみ・超過は拒否する。
EJSはエスケープ出力、ブラウザはtextContentを使う。DB接続には既存のdb.tsとDATABASE_URLを利用し、値はサーバー内に限定する。
HTTP例外はnext(error)に渡し、チャット専用のエラー処理で固定文を返す。既存AIの処理は変更しない。
Socketは各イベントで例外を捕捉し、安全なackまたは画面通知を返す。ログは問い合わせID、処理段階、エラーコードだけとする。
TOP・商品一覧・TODO・AI V1/V2・DB接続確認・未定義URL・既存エラー応答を変更前後で比較する。

## 前提・要確認事項

- 初期案は共通1室、1接続1席、複数タブは別枠、管理者も同条件。名前20文字、コメント500文字。満席時は手動再試行。
- 更新・失効・同期・応答待ちの各時間は仮値。通信遅延、DB負荷、異常終了からの復帰時間を測り調整する。
- 配置先は未確定。まずローカルで検証し、長時間接続と同期処理の実行条件を確認してから公開方法を決める。
- 本文は設計段階の記録。テスト結果は実測後に06_test_results.mdへ記録する。
