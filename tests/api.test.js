import test, { before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { getPlatformProxy } from 'wrangler';
import { handle, weekly } from '../server/src/index.js';
import { periodAt } from '../server/src/period.js';
import { clearCache } from '../server/src/rankings.js';
import { gameConfig as cfg } from '../shared/gameConfig.js';
import { playGame } from '../scripts/balance.mjs';

let mf, env, now; const T0 = Date.parse('2027-01-06T12:00:00+09:00'), WEEK = 7 * 864e5;
before(async () => { mf = await getPlatformProxy({ configPath: 'server/wrangler.toml', persist: false }); env = { DB: mf.env.DB, ALLOWED_ORIGINS: 'https://me.github.io' }; for (const s of (readFileSync('server/migrations/0001_init.sql', 'utf8') + readFileSync('server/migrations/0002_balls_left.sql', 'utf8')).replace(/--.*$/gm, '').split(';')) if (s.trim()) await env.DB.prepare(s).run(); });
after(() => mf.dispose());
beforeEach(async () => { now = T0; clearCache(); for (const t of ['score_counts', 'weekly_rankings', 'weekly_records', 'transfer_codes', 'devices', 'players', 'periods']) await env.DB.prepare(`DELETE FROM ${t}`).run(); });
const call = async (method, path, body, token, origin = 'https://me.github.io') => { const r = await handle(new Request('https://api.test' + path, { method, headers: { origin, ...(token ? { authorization: 'Bearer ' + token } : {}) }, body: body && JSON.stringify(body) }), env, now); return { ...(r.status === 204 ? {} : await r.json()), status: r.status, headers: r.headers }; };
const join = async (n) => (await call('POST', '/api/players', { nickname: n })).token;
const rec = (core) => ({ recordId: randomUUID(), gameVersion: cfg.gameVersion, rulesVersion: cfg.rulesVersion, destroyed: core.total, clearedAll: core.status === 'gameClear', shots: core.shots });
const game = (want) => { for (let i = 0; i < 4000; i++) { const c = playGame([0, 0.3, 0.6, 1, 1.6][i % 5], i % 2 === 0); if (want(c)) return c; } throw new Error('no such game'); };
const send = (t, c) => call('POST', '/api/records', rec(c), t);

test('登録・情報取得・改名、不適切な名前と認証なしの拒否', async () => {
  const t = await join('たろう'); assert.equal((await call('GET', '/api/players/me', null, t)).nickname, 'たろう'); assert.ok(await join('たろう'));
  assert.equal((await call('PATCH', '/api/players/me', { nickname: 'じろう' }, t)).nickname, 'じろう'); assert.equal((await call('POST', '/api/players', { nickname: '死ね' })).status, 400);
  assert.equal((await call('GET', '/api/players/me')).status, 401); assert.equal((await call('GET', '/api/players/me', null, t.slice(0, -1) + (t.endsWith('0') ? '1' : '0'))).status, 401);
});
test('許可していないサイトからは使えない', async () => { assert.equal((await call('GET', '/api/period', null, null, 'https://evil.example')).status, 403); const o = await call('OPTIONS', '/api/records'); assert.equal(o.status, 204); assert.equal(o.headers.get('access-control-allow-origin'), 'https://me.github.io'); });
test('最高記録を維持し、低い記録では上書きしない', async () => {
  const t = await join('たろう'), hi = game((c) => c.total >= 20 && c.status !== 'gameClear'), lo = game((c) => c.total < 15);
  assert.equal((await send(t, hi)).improved, true); const r = await send(t, lo); assert.equal(r.improved, false); assert.equal(r.best.destroyed, hi.total);
  const s = await env.DB.prepare('SELECT SUM(players) n FROM score_counts').first(); assert.equal(s.n, 1);
});
test('全クリア優先・枚数順・同順位は1,1,3,4', async () => {
  const c1 = game((c) => c.status === 'gameClear'), c2 = game((c) => c.status === 'gameClear' && c.balls === c1.balls); const a = game((c) => c.status === 'gameOver' && c.total >= 24), b = game((c) => c.total < 14);
  const toks = []; for (const [n, g] of [['低い人', b], ['高い人', a], ['クリアA', c1], ['クリアB', c2]]) { const t = await join(n); toks.push(t); assert.equal((await send(t, g)).status, 200); clearCache(); }
  const r = await call('GET', '/api/rankings/current', null, toks[0]); assert.deepEqual(r.top.map((x) => x.rank), [1, 1, 3, 4]); assert.equal(r.top[2].nickname, '高い人'); assert.equal(r.me.rank, 4); assert.equal(r.top[3].mine, true); assert.ok(!JSON.stringify(r).includes('player_id'));
  await call('PATCH', '/api/players/me', { nickname: '新しい名前' }, toks[0]); assert.equal((await call('GET', '/api/rankings/current', null, toks[0])).me.nickname, '新しい名前');
});
test('全クリア同士は残り球数の多い順。以前の記録も消さずに移行できる', async () => {
  const few = game((c) => c.status === 'gameClear' && c.balls <= 1), many = game((c) => c.status === 'gameClear' && c.balls >= 3), none = game((c) => c.total > 25 && c.status === 'gameOver');
  const a = await join('少ない人'), b = await join('多い人'), o = await join('未クリア'); await send(a, few); await send(b, many); await send(o, none);
  const names = async () => { clearCache(); const r = await call('GET', '/api/rankings/current', null, a); return { top: r.top.map((x) => [x.rank, x.nickname, x.ballsLeft]), me: r.me.rank }; };
  const want = { top: [[1, '多い人', many.balls], [2, '少ない人', few.balls], [3, '未クリア', null]], me: 2 }; assert.deepEqual(await names(), want);
  // 移行前の状態(全クリアは一律136)に戻してから移行する
  await env.DB.batch(["UPDATE weekly_rankings SET score_key = 136 WHERE cleared_all = 1", "DELETE FROM score_counts WHERE score_key >= 136", "INSERT INTO score_counts VALUES ('2027-01-04', 136, 2)"].map((q) => env.DB.prepare(q))); assert.equal((await names()).me, 1);
  for (let i = 0; i < 2; i++) for (const q of readFileSync('server/migrations/0002_balls_left.sql', 'utf8').replace(/--.*$/gm, '').split(';')) if (q.trim()) await env.DB.prepare(q).run();
  assert.deepEqual(await names(), want);
  const better = await send(a, game((c) => c.status === 'gameClear' && c.balls > few.balls)); assert.equal(better.improved, true); assert.equal((await send(a, game((c) => c.status === 'gameClear' && c.balls <= few.balls && c !== few))).improved, false);
  assert.equal((await env.DB.prepare('SELECT SUM(players) n FROM score_counts').first()).n, 3);
});
test('同じ記録の再送・同時送信は1件だけ、他人の記録の流用は拒否', async () => {
  const t = await join('たろう'), u = await join('はなこ'), r = rec(game((c) => c.total > 5));
  const all = await Promise.all([1, 2, 3].map(() => call('POST', '/api/records', r, t))); assert.ok(all.every((x) => x.status === 200)); assert.equal((await env.DB.prepare('SELECT COUNT(*) n FROM weekly_records').first()).n, 1);
  assert.equal((await call('POST', '/api/records', r, u)).error, 'copied'); assert.equal((await call('POST', '/api/records', { ...r, recordId: randomUUID() }, u)).status, 422);
});
test('改ざんした記録を拒否し、順位表に載せない', async () => {
  const t = await join('たろう'), g = game((c) => c.total < 20), r = rec(g), bad = async (x) => (await call('POST', '/api/records', { ...r, ...x }, t)).status;
  assert.equal(await bad({ destroyed: 36, clearedAll: true }), 422); assert.equal(await bad({ destroyed: r.destroyed + 1 }), 422); assert.equal(await bad({ shots: r.shots.slice(1) }), 422); assert.equal(await bad({ shots: 'x' }), 422); assert.equal(await bad({ rulesVersion: '0' }), 409); assert.equal(await bad({ recordId: 'x' }), 400);
  assert.equal((await call('GET', '/api/rankings/current')).top.length, 0);
});
test('週の境目は日本時間の月曜0時', () => { const e = Date.parse('2027-01-11T00:00:00+09:00'); assert.equal(periodAt(e - 1).periodId, '2027-01-04'); assert.equal(periodAt(e).periodId, '2027-01-11'); assert.equal(periodAt(e).startsAt, e); assert.equal(periodAt(e - 1).endsAt, e); });
test('週が替わると新しい順位表になり、前週は確定して閲覧できる', async () => {
  const t = await join('たろう'), u = await join('はなこ'), a = game((c) => c.total > 18), b = game((c) => c.total < 14); await send(t, a); await send(u, b);
  now += WEEK; clearCache(); assert.equal((await call('GET', '/api/rankings/current', null, t)).top.length, 0);
  const past = async () => call('GET', '/api/rankings/past/2027-01-04', null, u); assert.equal((await past()).me.rank, 2); await weekly(env, now); await weekly(env, now); clearCache();
  const p = await past(); assert.equal(p.me.rank, 2); assert.equal(p.top[0].nickname, 'たろう'); assert.equal((await env.DB.prepare('SELECT final_rank r FROM weekly_rankings WHERE nickname_snapshot = ?').bind('はなこ').first()).r, 2);
  const l = await call('GET', '/api/rankings/past', null, u); assert.equal(l.periods.length, 1); assert.equal(l.periods[0].me.rank, 2); assert.equal((await call('GET', '/api/rankings/past/2027-01-11')).status, 404); assert.equal((await call('GET', '/api/rankings/past/2027-01-05')).status, 404);
  now += 6 * WEEK; await weekly(env, now); assert.equal((await env.DB.prepare('SELECT COUNT(*) n FROM weekly_records').first()).n, 0); clearCache(); assert.equal((await past()).top.length, 2);
});
test('引き継ぎ: 復元・旧端末の停止・コードは1回だけ・再発行で旧コード無効', async () => {
  const old = await join('たろう'); await send(old, game((c) => c.total > 10)); const c1 = (await call('POST', '/api/transfer/issue', { settings: { bgmVolume: 25, bgmOn: false, evil: 'x' } }, old)).code; assert.match(c1, /^([2-9A-HJ-NP-Z]{4}-){4}[2-9A-HJ-NP-Z]{4}$/);
  const c2 = (await call('POST', '/api/transfer/issue', { settings: { bgmVolume: 25, bgmOn: false, evil: 'x' } }, old)).code; assert.equal((await call('POST', '/api/transfer/redeem', { code: c1 })).status, 400);
  assert.ok(!JSON.stringify((await env.DB.prepare('SELECT * FROM transfer_codes').all()).results).includes(c2.replaceAll('-', '')));
  const two = await Promise.all([1, 2].map(() => call('POST', '/api/transfer/redeem', { code: c2.toLowerCase().replaceAll('-', ' ') }))); assert.deepEqual(two.map((x) => x.status).sort(), [200, 400]); const n = two.find((x) => x.status === 200);
  assert.equal(n.nickname, 'たろう'); assert.deepEqual(n.settings, { bgmOn: false, bgmVolume: 25 }); assert.equal((await call('GET', '/api/rankings/current', null, n.token)).me.rank, 1);
  const r = await send(old, game((c) => c.total > 10)); assert.equal(r.status, 403); assert.equal(r.error, 'device_inactive'); assert.ok(await join('たろう2')); assert.equal((await call('POST', '/api/transfer/redeem', { code: c2 })).status, 400);
});
test('壊れた入力でもサーバーエラーにならない', async () => { const t = await join('たろう'); for (const b of [{}, { shots: [{}] }, { ...rec(game(() => true)), shots: [null] }]) assert.ok((await call('POST', '/api/records', b, t)).status < 500); assert.equal((await handle(new Request('https://api.test/api/players', { method: 'POST', body: '[' }), env, now)).status, 400); assert.equal((await handle(new Request('https://api.test/api/players', { method: 'POST', body: 'x'.repeat(9000) }), env, now)).status, 413); });
