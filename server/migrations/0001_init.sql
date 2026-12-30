CREATE TABLE players (
  player_id TEXT PRIMARY KEY,
  nickname TEXT NOT NULL,
  active_device_id TEXT NOT NULL,
  settings_json TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
) WITHOUT ROWID;

CREATE TABLE devices (
  device_id TEXT PRIMARY KEY,
  player_id TEXT NOT NULL REFERENCES players(player_id),
  device_token_hash TEXT NOT NULL,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at INTEGER NOT NULL,
  last_seen_at INTEGER NOT NULL
) WITHOUT ROWID;
-- 1人につき有効な端末は1台だけ
CREATE UNIQUE INDEX devices_one_active ON devices(player_id) WHERE is_active = 1;

CREATE TABLE transfer_codes (
  transfer_code_hash TEXT PRIMARY KEY,
  player_id TEXT NOT NULL REFERENCES players(player_id),
  created_at INTEGER NOT NULL,
  used_at INTEGER,
  used_by_device_id TEXT,
  revoked_at INTEGER
) WITHOUT ROWID;
CREATE UNIQUE INDEX transfer_one_live ON transfer_codes(player_id) WHERE used_at IS NULL AND revoked_at IS NULL;

CREATE TABLE periods (
  period_id TEXT PRIMARY KEY, -- 開始日(月曜)の日付 YYYY-MM-DD
  starts_at INTEGER NOT NULL,
  ends_at INTEGER NOT NULL,
  finalized_at INTEGER
) WITHOUT ROWID;

-- 受理した記録(検査用の入力ログつき)。約5週間で消す。
CREATE TABLE weekly_records (
  record_id TEXT PRIMARY KEY,
  player_id TEXT NOT NULL REFERENCES players(player_id),
  period_id TEXT NOT NULL REFERENCES periods(period_id),
  cleared_all INTEGER NOT NULL,
  destroyed_panels INTEGER NOT NULL CHECK (destroyed_panels BETWEEN 0 AND 36),
  stage_results TEXT NOT NULL,
  shot_log TEXT NOT NULL,
  log_hash TEXT NOT NULL,
  game_version TEXT NOT NULL,
  rules_version TEXT NOT NULL,
  submitted_at INTEGER NOT NULL,
  validation_status TEXT NOT NULL
) WITHOUT ROWID;
CREATE UNIQUE INDEX weekly_records_log ON weekly_records(log_hash);
CREATE INDEX weekly_records_period ON weekly_records(period_id);

-- 週ごとの各プレイヤーの最高記録。終了後もそのまま過去ランキングとして残す。
CREATE TABLE weekly_rankings (
  period_id TEXT NOT NULL REFERENCES periods(period_id),
  player_id TEXT NOT NULL REFERENCES players(player_id),
  score_key INTEGER NOT NULL, -- 全クリア×100 + 破壊枚数
  destroyed_panels INTEGER NOT NULL,
  cleared_all INTEGER NOT NULL,
  nickname_snapshot TEXT NOT NULL,
  achieved_at INTEGER NOT NULL,
  final_rank INTEGER,
  PRIMARY KEY (period_id, player_id)
) WITHOUT ROWID;
CREATE INDEX weekly_rankings_order ON weekly_rankings(period_id, score_key DESC, achieved_at);
CREATE INDEX weekly_rankings_player ON weekly_rankings(player_id, period_id);

-- 得点ごとの人数。順位を数十行の読み取りで求めるための集計(無料枠の節約)。
CREATE TABLE score_counts (
  period_id TEXT NOT NULL,
  score_key INTEGER NOT NULL,
  players INTEGER NOT NULL,
  PRIMARY KEY (period_id, score_key)
) WITHOUT ROWID;
