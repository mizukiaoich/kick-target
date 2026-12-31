# キックターゲット

フリックでゴールの9枚のパネルを割る、全4ステージの3Dブラウザゲームです。ゲーム本体は GitHub Pages、週間ランキングは Cloudflare Workers + D1 の無料枠で動かします。画像・音楽・効果音・3Dモデルはすべてプログラムで生成したオリジナルです(書体のみ RocknRoll One、SIL OFL 1.1)。

## 公開手順

### 1. ゲームだけを公開する(GitHubのみ)

1. GitHub で公開(Public)リポジトリを作り、このフォルダの中身を `main` ブランチに入れる。
2. リポジトリの Settings → Pages → Source を **GitHub Actions** にする。
3. Actions の「テストして公開」を実行する(`main` への push でも動く)。
4. `https://ユーザー名.github.io/リポジトリ名/` で遊べる。ランキング画面は「準備中」と表示される。

### 2. ランキングを有効にする(Cloudflare)

1. Cloudflare で API トークンを作る。テンプレート「Edit Cloudflare Workers」を選び、権限に **Account / D1 / Edit** を加える。
2. GitHub の Settings → Secrets and variables → Actions に登録する。

   | 種類 | 名前 | 値 |
   |---|---|---|
   | Secret | `CLOUDFLARE_API_TOKEN` | 1で作ったトークン |
   | Secret | `CLOUDFLARE_ACCOUNT_ID` | Cloudflare のアカウントID |
   | Variable | `API_BASE` | `https://kick-target-api.あなたのサブドメイン.workers.dev` |

3. Actions をもう一度実行する。D1 の作成、テーブルの作成、API の公開、ゲームの再公開まで自動で行う。
4. `API_BASE` の URL に `/api/health` を付けて開き、`{"ok":true}` が出れば動いている。

独自ドメインでゲームを公開するときは、Variable `EXTRA_ORIGIN` に `https://ドメイン` を加える。トークンやIDをファイルに書かないこと。`API_BASE` は公開されても問題ない値です。

### 3. 公開前に必ず行うこと

- `public/privacy.html` と `public/terms.html` の運営者名と連絡先が正しいか確かめる。
- 自分のスマートフォンの実機で操作感を確かめる。

### 手元のPCから Cloudflare に公開する場合

```sh
npm ci
CLOUDFLARE_API_TOKEN=... CLOUDFLARE_ACCOUNT_ID=... ALLOWED_ORIGINS=https://ユーザー名.github.io npm run api:deploy
```

## 今週のランキングを消す

Actions → 「今週のランキングを消す」→ Run workflow で、確認欄に「消す」と入力する。今週の記録だけが消え、プレイヤーと過去の週は残る。元には戻せない。

## 開発

Node.js 22 が必要です。

```sh
npm ci
npm run dev        # ゲーム http://localhost:5173
npm run api:dev    # 手元のランキングAPI http://localhost:8787
VITE_API_BASE=http://localhost:8787 npm run dev   # 両方をつなぐ
npm test           # 自動テスト
npm run balance    # 難易度の目安を計算
npm run build      # dist/ に公開用ファイルを出力
```

## 調整する場所

| 変えたいもの | ファイル |
|---|---|
| ボール数、補充数、重力、空気抵抗、カーブ、初速、パネルの大きさとすき間、終了判定 | `shared/gameConfig.js` |
| 障害物の位置、速さ、移動範囲 | `shared/stageConfig.js` |
| フリックの感度、カメラ、演出時間、色、振動 | `src/config/viewConfig.js` |

`shared/` の数値や計算を変えたら、`gameConfig.js` の `rulesVersion` を必ず1つ上げてください。古いルールで遊んだ記録をサーバーが誤って判定するのを防ぎます。週の途中で変えると、新旧のルールの記録が同じ順位表に並ぶので、月曜の切り替え直後がおすすめです。

ここにある数値はすべて本作の仮の調整値です。原作の数値として確認したものはありません。

## 構成

```
shared/   ルールと物理。端末とサーバーが同じコードを使う
src/      ゲーム画面(game 進行 / scene 3D描画 / input 操作 / ui 画面 / audio 音 / services 保存と通信)
server/   Cloudflare Workers API と D1 のテーブル定義
tests/    自動テスト
scripts/  難易度計算、API公開、書体の作り直し
```

**物理演算**: 候補の cannon-es は使わず、専用の計算を書きました。サーバーがシュート入力から試合を再計算して検証するため、どのブラウザでも同じ結果になる必要があるからです。

**進行**: `TITLE → STAGE_START → READY → SHOOTING → SHOT_RESULT → …→ RESULT`。定義は `src/game/GameState.js`。一時停止は独立した印で管理します。

## ランキングの仕組み

- 端末はシュート入力を送り、サーバーが全試合を再計算して枚数とクリアを決める。申告と合わない記録、順序や間隔がおかしい記録、他人の記録の流用は登録しない。
- 週はサーバー時刻で決まる(日本時間の月曜0:00〜日曜23:59:59)。オフラインの記録は、**サーバーに届いた週**の記録になる。
- 順位は、全クリア優先 → 全クリア同士は残り球数の多い順 → 未クリアは破壊枚数の多い順。すべて同じなら同順位。
- 記録IDと入力ログの一意制約で二重登録を防ぐ。
- 再計算で防げるのは「ルール上ありえない記録」です。自動操作で正しい入力を作る不正までは防げません。

| API | 内容 |
|---|---|
| `POST /api/players` | 初回登録 |
| `GET` `PATCH /api/players/me` | 自分の情報、改名 |
| `POST /api/records` | 記録の送信と検証 |
| `GET /api/period` | 開催期間とサーバー時刻 |
| `GET /api/rankings/current` | TOP100 と自分の順位 |
| `GET /api/rankings/past`、`/past/:週` | 過去の一覧、詳細 |
| `POST /api/transfer/issue`、`/redeem` | 引き継ぎコードの発行、使用 |

## 無料枠の目安(2026年12月に確認)

| | 1日の上限 | このゲームでの使い方 |
|---|---|---|
| Workers | 10万リクエスト | 1プレイの送信で1〜2回、ランキング画面は30秒ごとに1〜2回 |
| D1 読み取り | 500万行 | TOP100は15秒間使い回す。自分の順位は集計表から数十行 |
| D1 書き込み | 10万行 | 1記録あたり3〜8行(実測)、後の削除分を含めて約10行。1日およそ1万プレイが目安 |

上限を超えてもゲーム本体は遊べます。記録は端末に残り、翌日以降に送り直します。使用量は Cloudflare ダッシュボードの Workers & Pages と D1 の画面で確認できます。検査用の入力ログは約5週間で消し、週間結果は残します。

## 未実装・制限

- iPhone の Safari は振動に対応していないため、振動しない。
- 不適切なニックネームの一覧は基本的な語だけ(`shared/nickname.js`)。必要に応じて追加する。
- 管理画面はない。記録やプレイヤーの削除は D1 の画面から行う。
- 認証情報を失い、引き継ぎコードもない場合、プレイヤーは復元できない。
- 多人数が同時に使う負荷テストは未実施。
- ルール変更中に旧版で遊んだ、送信待ちの記録は登録できない。

## 練習モード

タイトルの「練習」で、13種類の仕掛けつきコース(`shared/courses.js`)を遊べる。結果は端末にもサーバーにも記録しない。`node scripts/courses-check.mjs` で、全パネルに当てられるかと難しさの目安を確かめられる。

## 変更記録

- 1.1.1: 練習コースの難しさを調整(上手な人の通しクリア率が15%以上。`scripts/courses-clear.mjs` で計算)
- 1.1.0: 練習モード(仕掛けつき13コース)を追加
- 1.0.8: 全クリア同士の順位を残り球数で決めるように変更(既存の記録にも反映)
- 1.0.7: iPhoneなど縦の短い画面で情報欄とゴールが重なる不具合を修正。設定に「ステージ情報の位置」「画面の大きさ」を追加
- 1.0.6: ステージクリア時の補充を5球から3球に変更(`rulesVersion` を4に)
- 1.0.5: ステージクリア時の補充を9球から5球に変更(`rulesVersion` を3に)
- 1.0.4: プライバシーポリシーと利用規約に運営者名と連絡先を記入
- 1.0.3: ステージクリア時の補充を3球から9球に変更(`rulesVersion` を2に)
- 1.0.2: 上段の高さを狙いやすく調整(`viewConfig.js` の `topAssist`)
- 1.0.1: 中段の高さを狙いやすく調整(`viewConfig.js` の `gain` と `midAssist`)
- 1.0.0: ゲーム本体、4ステージ、オフライン対応、週間ランキング、引き継ぎ、自動公開
