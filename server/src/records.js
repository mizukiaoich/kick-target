import { gameConfig } from '../../shared/gameConfig.js';
import { stages } from '../../shared/stageConfig.js';
import { GameCore, replay } from '../../shared/core.js';
import { sha256 } from './crypto.js';
import { rankOf, CLEAR_KEY } from './rankings.js';
import { HttpError } from './http.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

// 起動時に計算を一度温めておき、最初のリクエストが無料枠のCPU時間(10ms)に近づかないようにする
for (let i = 0; i < 24; i++) {
  const c = new GameCore(gameConfig, stages); c.stageIndex = i % stages.length; c.loadStage();
  c.shoot({ x: (i % 7) * 900 - 2700, y: (i % 5) * 800 + 300, c: (i % 3) * 150 - 150, l: 500, q: 500, d: 150 }); c.runShot();
}

// 端末の自己申告は使わず、シュート入力から遊び直した結果だけを記録にする
export function verify(body) {
  if (!UUID.test(body.recordId || '')) throw new HttpError(400, 'bad_record', '記録の形式が正しくありません。');
  if (body.rulesVersion !== gameConfig.rulesVersion || typeof body.gameVersion !== 'string' || body.gameVersion.length > 20) throw new HttpError(409, 'version', 'ゲームが更新される前の記録のため、登録できません。');
  const r = replay(body.shots, gameConfig, stages);
  if (!r.ok) throw new HttpError(422, 'invalid_' + r.reason, '記録の内容を確認できませんでした。');
  if (r.destroyed !== body.destroyed || r.clearedAll !== body.clearedAll) throw new HttpError(422, 'mismatch', '記録の内容を確認できませんでした。');
  return r;
}

export async function submitRecord(db, player, body, now, period) {
  const result = verify(body);
  const answer = async (extra) => {
    const me = await rankOf(db, period.periodId, player.player_id);
    return { status: 'accepted', periodId: period.periodId, rank: me?.rank, best: me && { destroyed: me.destroyed, clearedAll: me.clearedAll, ballsLeft: me.ballsLeft }, ...extra };
  };
  const log = JSON.stringify(body.shots.map((s) => [s.s, s.t, s.x, s.y, s.c, s.l, s.q, s.d])), hash = await sha256(log);
  const dup = await db.prepare('SELECT record_id, player_id FROM weekly_records WHERE record_id = ?1 OR log_hash = ?2').bind(body.recordId, hash).first();
  if (dup) {
    if (dup.player_id === player.player_id) return answer({ duplicate: true, improved: false }); // 再送。もう受理している
    throw new HttpError(422, 'copied', 'この記録はすでに使われています。');
  }
  const cleared = result.clearedAll ? 1 : 0, key = cleared ? CLEAR_KEY + result.ballsLeft : result.destroyed, id = period.periodId, pid = player.player_id;
  const improve = 'NOT EXISTS (SELECT 1 FROM weekly_rankings WHERE period_id = ?1 AND player_id = ?2 AND score_key >= ?3)';
  let r;
  try {
    // batch は1つのトランザクション。途中で失敗すればすべて取り消される
    r = await db.batch([
      db.prepare('INSERT OR IGNORE INTO periods (period_id, starts_at, ends_at) VALUES (?, ?, ?)').bind(id, period.startsAt, period.endsAt),
      db.prepare('INSERT INTO weekly_records (record_id, player_id, period_id, cleared_all, destroyed_panels, stage_results, shot_log, log_hash, game_version, rules_version, submitted_at, validation_status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, \'verified\')')
        .bind(body.recordId, pid, id, cleared, result.destroyed, JSON.stringify(result.stageResults), log, hash, body.gameVersion, body.rulesVersion, now),
      db.prepare(`UPDATE score_counts SET players = players - 1 WHERE period_id = ?1 AND score_key = (SELECT score_key FROM weekly_rankings WHERE period_id = ?1 AND player_id = ?2) AND ${improve}`).bind(id, pid, key),
      db.prepare(`INSERT INTO score_counts (period_id, score_key, players) SELECT ?1, ?3, 1 WHERE ${improve} ON CONFLICT (period_id, score_key) DO UPDATE SET players = players + 1`).bind(id, pid, key),
      db.prepare(`INSERT INTO weekly_rankings (period_id, player_id, score_key, destroyed_panels, cleared_all, nickname_snapshot, achieved_at)
        SELECT ?1, ?2, ?3, ?4, ?5, nickname, ?6 FROM players WHERE player_id = ?2
        ON CONFLICT (period_id, player_id) DO UPDATE SET score_key = excluded.score_key, destroyed_panels = excluded.destroyed_panels, cleared_all = excluded.cleared_all, nickname_snapshot = excluded.nickname_snapshot, achieved_at = excluded.achieved_at
        WHERE excluded.score_key > weekly_rankings.score_key`).bind(id, pid, key, result.destroyed, cleared, now),
    ]);
  } catch (e) {
    if (/UNIQUE constraint failed: weekly_records/.test(String(e))) { // 同じ記録が同時に届いた
      const again = await db.prepare('SELECT player_id FROM weekly_records WHERE record_id = ?1 OR log_hash = ?2').bind(body.recordId, hash).first();
      if (again?.player_id === pid) return answer({ duplicate: true, improved: false });
      throw new HttpError(422, 'copied', 'この記録はすでに使われています。');
    }
    throw e;
  }
  return answer({ improved: r[4].meta.changes > 0 });
}
