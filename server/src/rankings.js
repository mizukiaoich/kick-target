const MAX = 100;
// 並び順の値。未クリアは破壊枚数、全クリアはこの値 + 残り球数
export const CLEAR_KEY = 136;
const cache = new Map(); // 同じ拠点での連続アクセスの読み取りを減らす短い記憶

async function topRows(db, periodId, now, ttl) {
  const c = cache.get(periodId); if (c && now - c.at < ttl && now >= c.at) return c.rows;
  const { results } = await db.prepare('SELECT player_id, nickname_snapshot AS nickname, destroyed_panels, cleared_all, score_key FROM weekly_rankings WHERE period_id = ? ORDER BY score_key DESC, achieved_at LIMIT ?').bind(periodId, MAX).all();
  let rank = 0, prev = null;
  const rows = results.map((r, i) => { if (r.score_key !== prev) { rank = i + 1; prev = r.score_key; } return { ...r, rank }; }); // 1位, 1位, 3位, 4位
  cache.delete(periodId); cache.set(periodId, { at: now, rows }); if (cache.size > 30) cache.delete(cache.keys().next().value);
  return rows;
}
export const clearCache = () => cache.clear();
const pub = (r, rank) => ({ rank, nickname: r.nickname, destroyed: r.destroyed_panels, clearedAll: !!r.cleared_all, ballsLeft: r.cleared_all ? r.score_key - CLEAR_KEY : null });

export async function rankOf(db, periodId, playerId) {
  const r = await db.prepare(`SELECT nickname_snapshot AS nickname, destroyed_panels, cleared_all, score_key, final_rank,
    1 + COALESCE((SELECT SUM(players) FROM score_counts c WHERE c.period_id = w.period_id AND c.score_key > w.score_key), 0) AS rank
    FROM weekly_rankings w WHERE period_id = ? AND player_id = ?`).bind(periodId, playerId).first();
  return r ? pub(r, r.final_rank ?? r.rank) : null;
}
export async function board(db, period, playerId, now, ttl) {
  const [rows, me] = await Promise.all([topRows(db, period.periodId, now, ttl), playerId ? rankOf(db, period.periodId, playerId) : null]);
  return { period, now, top: rows.map((r) => ({ ...pub(r, r.rank), ...(r.player_id === playerId ? { mine: true } : {}) })), me };
}
export async function pastPeriods(db, now, playerId) {
  const { results } = await db.prepare('SELECT period_id, starts_at, ends_at FROM periods WHERE ends_at <= ? ORDER BY period_id DESC LIMIT 260').bind(now).all();
  const mine = new Map();
  if (playerId) {
    const m = await db.prepare(`SELECT w.period_id, nickname_snapshot AS nickname, destroyed_panels, cleared_all, score_key,
      COALESCE(final_rank, 1 + COALESCE((SELECT SUM(players) FROM score_counts c WHERE c.period_id = w.period_id AND c.score_key > w.score_key), 0)) AS rank
      FROM weekly_rankings w WHERE player_id = ? ORDER BY period_id DESC LIMIT 260`).bind(playerId).all();
    for (const r of m.results) mine.set(r.period_id, pub(r, r.rank));
  }
  return results.map((p) => ({ periodId: p.period_id, startsAt: p.starts_at, endsAt: p.ends_at, me: mine.get(p.period_id) || null }));
}
// 終わった週の順位を書き込んで確定する。何度実行しても結果は同じ。
export async function finalize(db, now) {
  const { results } = await db.prepare('SELECT period_id FROM periods WHERE ends_at <= ? AND finalized_at IS NULL LIMIT 10').bind(now).all();
  for (const { period_id: id } of results) {
    await db.batch([
      db.prepare(`UPDATE weekly_rankings SET final_rank = r.rk FROM (SELECT player_id AS pid, RANK() OVER (ORDER BY score_key DESC) AS rk FROM weekly_rankings WHERE period_id = ?1) AS r
        WHERE weekly_rankings.period_id = ?1 AND weekly_rankings.player_id = r.pid`).bind(id),
      db.prepare('UPDATE periods SET finalized_at = ? WHERE period_id = ?').bind(now, id),
    ]);
  }
  return results.length;
}
