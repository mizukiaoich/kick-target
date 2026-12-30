import { HttpError, json, readJson, cors } from './http.js';
import { periodAt } from './period.js';
import { authenticate, register, rename, issueCode, redeemCode } from './players.js';
import { submitRecord } from './records.js';
import { board, pastPeriods, finalize } from './rankings.js';

async function limit(req, env, kind) {
  const rl = env[kind]; if (!rl) return;
  const { success } = await rl.limit({ key: req.headers.get('cf-connecting-ip') || 'local' });
  if (!success) throw new HttpError(429, 'rate_limited', 'アクセスが多すぎます。1分ほど待ってからお試しください。');
}
async function route(req, env, now) {
  const { pathname: p } = new URL(req.url), db = env.DB, key = `${req.method} ${p}`, period = periodAt(now);
  await limit(req, env, req.method === 'GET' ? 'RL_READ' : 'RL_WRITE');
  switch (key) {
    case 'GET /api/health': return { ok: true };
    case 'GET /api/period': return { period, now };
    case 'POST /api/players': return register(db, await readJson(req), now);
    case 'GET /api/players/me': { const d = await authenticate(req, db, now); return { nickname: d.nickname }; }
    case 'PATCH /api/players/me': return rename(db, await authenticate(req, db, now), await readJson(req), now, period);
    case 'POST /api/records': return submitRecord(db, await authenticate(req, db, now), await readJson(req), now, period);
    case 'GET /api/rankings/current': { const d = await authenticate(req, db, now, false); return board(db, period, d?.player_id, now, 15000); }
    case 'GET /api/rankings/past': { const d = await authenticate(req, db, now, false); return { periods: await pastPeriods(db, now, d?.player_id) }; }
    case 'POST /api/transfer/issue': return issueCode(db, await authenticate(req, db, now), await readJson(req), now);
    case 'POST /api/transfer/redeem': return redeemCode(db, await readJson(req), now);
  }
  const m = /^\/api\/rankings\/past\/(\d{4}-\d{2}-\d{2})$/.exec(p);
  if (req.method === 'GET' && m) {
    const at = Date.parse(m[1] + 'T00:00:00+09:00'), q = Number.isFinite(at) ? periodAt(at) : null;
    if (!q || q.periodId !== m[1] || q.endsAt > now) throw new HttpError(404, 'not_found', 'このランキングは見つかりません。');
    const d = await authenticate(req, db, now, false); return board(db, q, d?.player_id, now, 300000);
  }
  throw new HttpError(404, 'not_found', '見つかりません。');
}
export async function handle(req, env, now = Date.now()) {
  const c = cors(req, env); let res;
  if (!c.ok) res = json({ error: 'origin', message: 'このサイトからは利用できません。' }, 403);
  else if (req.method === 'OPTIONS') res = new Response(null, { status: 204 });
  else try { res = json(await route(req, env, now)); } catch (e) {
    if (e instanceof HttpError) { if (e.status === 422) console.warn('rejected', e.code); res = json({ error: e.code, message: e.message }, e.status); }
    else { console.error(e); res = json({ error: 'server', message: 'サーバーでエラーが起きました。時間をおいて試してください。' }, 500); }
  }
  for (const [k, v] of Object.entries(c.headers)) res.headers.set(k, v);
  return res;
}
export async function weekly(env, now = Date.now()) {
  await finalize(env.DB, now);
  // 検査用の入力ログは約5週間で消す(ランキング結果は残る)。1回の量を抑え、残りは次の週に消す
  const old = periodAt(now - 35 * 86400000).periodId;
  await env.DB.prepare('DELETE FROM weekly_records WHERE record_id IN (SELECT record_id FROM weekly_records WHERE period_id < ? LIMIT 20000)').bind(old).run();
}
export default { fetch: (req, env) => handle(req, env), scheduled: (e, env, ctx) => ctx.waitUntil(weekly(env)) };
