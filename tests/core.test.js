import test from 'node:test';
import assert from 'node:assert/strict';
import { gameConfig as cfg } from '../shared/gameConfig.js';
import { stages } from '../shared/stageConfig.js';
import { GameCore, quantizeInput, panelRects, obstacleX, replay, launch } from '../shared/core.js';
import { playGame } from '../scripts/balance.mjs';

const R = panelRects(cfg), hz = cfg.physics.hz;
const inp = (x, y, c = 0, l = 0.5, q = 0.5) => quantizeInput({ x, y, c, l, q, d: 150 }, cfg);
const fly = (core, i) => { const ev = [], path = []; assert.ok(core.shoot(i)); while (core.status === 'flying') { ev.push(...core.step()); if (core.ball) path.push({ ...core.ball }); } return { ev, path, hits: ev.at(-1).hits }; };
const at = (stage) => { const c = new GameCore(cfg, stages); c.stageIndex = stage; c.loadStage(); return c; };
const cx = (cfg.panel.width + cfg.panel.gap) / 2, midY = (R[0].y + R[3].y) / 2;

test('9枚それぞれを狙って1枚だけ割れる', () => { for (const r of R) { const c = at(0), { hits } = fly(c, inp(r.x, r.y)); assert.equal(hits, 1, `panel ${r.index}`); assert.equal(c.panels[r.index], false); } });
test('境目で2枚(横・縦)、4枚の角で4枚同時', () => { assert.equal(fly(at(0), inp(cx, R[0].y)).hits, 2); assert.equal(fly(at(0), inp(0, midY)).hits, 2); assert.equal(fly(at(0), inp(cx, midY)).hits, 4); });
test('割れたパネルは二度と数えない', () => { const c = at(0); fly(c, inp(0, R[4].y)); const r = fly(c, inp(0, R[4].y)); assert.equal(r.hits, 0); assert.equal(c.total, 1); });
test('パネルを割った後もボールは奥へ飛び続ける', () => { const { path } = fly(at(0), inp(0, R[4].y)); assert.ok(Math.min(...path.map((p) => p.z)) < -1); });
test('方向・長さ・速さで弾道が変わる', () => {
  assert.ok(launch(inp(-2, 2), cfg).vx < 0 && launch(inp(2, 2), cfg).vx > 0);
  assert.ok(launch(inp(0, 3), cfg).vy > launch(inp(0, 1), cfg).vy);
  assert.ok(-launch(inp(0, 2, 0, 0.9, 0.5), cfg).vz > -launch(inp(0, 2, 0, 0.3, 0.5), cfg).vz);
  assert.ok(-launch(inp(0, 2, 0, 0.5, 1), cfg).vz > -launch(inp(0, 2, 0, 0.5, 0), cfg).vz);
});
test('曲がりの向きと強さどおりにふくらみ、狙った所へ戻る', () => {
  const side = (c) => { const { path } = fly(at(0), inp(0, R[4].y, c)); const mid = path.find((p) => p.z < 5.5).x, end = path.find((p) => p.z < 0.3).x; return { mid, end }; };
  const r = side(0.2), rr = side(0.35), l = side(-0.2);
  assert.ok(r.mid > 1 && rr.mid > r.mid && l.mid < -1); assert.ok(Math.abs(r.end) < 0.15 && Math.abs(l.end) < 0.15);
});
test('低い球は芝で弾み、高すぎる球はバーを越えて外れる', () => { assert.ok(fly(at(0), inp(0, -3)).path.every((p) => p.y >= cfg.ball.radius - 1e-9)); assert.equal(fly(at(0), inp(0, 6)).hits, 0); });
test('すべてのシュートは有限時間で終わり、めり込みや異常値がない', () => {
  let s = 7; const rnd = () => ((s = (s * 48271) % 2147483647) / 2147483647);
  for (let n = 0; n < 3000; n++) { const c = at(n % 4); c.tick = Math.floor(rnd() * 2000); const { path } = fly(c, inp((rnd() - 0.5) * 14, rnd() * 9 - 2, (rnd() - 0.5), rnd(), rnd())); assert.ok(path.length <= cfg.shotEnd.maxSec * hz + 1); for (const p of path) assert.ok(Number.isFinite(p.x + p.y + p.z) && Math.abs(p.vx) + Math.abs(p.vy) + Math.abs(p.vz) < 120); }
});
test('固定障害物・動く障害物・ボードで弾かれ、その後も飛び続ける', () => {
  const run = (st, i, tick = 0) => { const c = at(st); c.tick = tick; const { ev, path } = fly(c, i), k = ev.find((e) => e.type === 'obstacle'); assert.ok(k, 'hit'); const n = path.findIndex((p) => p.z === k.z); assert.ok(path.length - n > 20); return c; };
  run(1, inp(1.9, 0.6)); run(2, inp(0, 0.6)); run(3, inp(1.9, 2.4)); assert.equal(at(1).obstacles.length, 2);
});
test('障害物に弾かれてからパネルに当たることもある', () => {
  let found = false; for (let x = -3; x < 3 && !found; x += 0.05) for (const y of [0.5, 1, 1.5, 2]) { const { ev } = fly(at(1), inp(x, y)); const a = ev.findIndex((e) => e.type === 'obstacle'), b = ev.findIndex((e) => e.type === 'panels'); if (a >= 0 && b > a) { found = true; break; } } assert.ok(found);
});
test('動く障害物は範囲内を一定速度で往復する', () => {
  const o = stages[2].obstacles[1]; let prev = obstacleX(o, 0, hz), turns = 0, dir = 0;
  for (let t = 1; t < 4000; t++) { const x = obstacleX(o, t, hz), d = Math.abs(x - prev); assert.ok(Math.abs(x - o.x) <= o.move.range + 1e-9 && d <= o.move.speed / hz + 1e-9); const nd = Math.sign(x - prev); if (dir && nd && nd !== dir) turns++; if (nd) dir = nd; prev = x; } assert.ok(turns >= 5);
});
test('全ステージの全パネルに、当てる方法がある', () => {
  for (let st = 0; st < 4; st++) for (const r of R) { let ok = false; for (let t = 0; t < 1500 && !ok; t += 60) for (const c of [0, 0.2, -0.2, 0.35, -0.35]) for (const l of [0.1, 0.9]) { const g = at(st); g.tick = t; fly(g, inp(r.x, r.y, c, l, l)); if (!g.panels[r.index]) { ok = true; break; } } assert.ok(ok, `stage ${st + 1} panel ${r.index + 1}`); }
});
test('飛行中は追加で撃てず、撃つたびに1球減り、0球でゲームオーバー', () => {
  const c = new GameCore(cfg, stages); c.shoot(inp(6, 6)); assert.equal(c.shoot(inp(0, 1)), false); assert.equal(c.balls, 9);
  while (c.status === 'flying') c.step(); for (let i = 0; i < 9; i++) fly(c, inp(6, 6)); assert.equal(c.status, 'gameOver'); assert.equal(c.shoot(inp(0, 1)), false); assert.deepEqual(c.summary().stageResults[0], { stage: 1, destroyed: 0, cleared: false, balls: 0 });
});
test('9枚でクリア、余り球の持ち越しと3球補充', () => { const c = new GameCore(cfg, stages); for (const r of R) fly(c, inp(r.x, r.y)); assert.equal(c.status, 'stageClear'); assert.equal(c.balls, 1 + 3); c.nextStage(); assert.equal(c.stageIndex, 1); assert.equal(c.remaining, 9); });
test('4ステージ通しでゲームクリアになり、記録の再計算と一致する', () => {
  const c = playGame(0); assert.equal(c.status, 'gameClear'); assert.equal(c.total, 36);
  const r = replay(JSON.parse(JSON.stringify(c.shots)), cfg, stages); assert.ok(r.ok && r.clearedAll); assert.equal(r.destroyed, 36);
});
test('再計算の早送りは、1歩ずつ進めた場合と結果も経過時間も同じ', () => { for (const x of [-2, -1, 0, 0.9, 3.1, 5]) for (const y of [0.3, 1.4, 2.6, 4.1]) for (let s = 0; s < 4; s++) { const a = at(s), b = at(s); a.tick = b.tick = 77; fly(a, inp(x, y)); b.shoot(inp(x, y)); b.runShot(); assert.equal(a.tick, b.tick); assert.deepEqual(a.panels, b.panels); } });
test('不正な記録は再計算で弾かれる', () => {
  const s = () => JSON.parse(JSON.stringify(playGame(0.5).shots)), reason = (f) => { const a = s(); const b = f(a) || a; return replay(b, cfg, stages).reason; };
  assert.equal(reason((a) => { a.pop(); }), 'unfinished'); assert.equal(reason((a) => { a[1].t = a[0].t; }), 'timing'); assert.equal(reason((a) => { a[0].x = 1e9; }), 'bad_input'); assert.equal(reason((a) => { a[0].s = 3; }), 'stage_order');
  assert.equal(reason(() => []), 'shot_count'); assert.equal(reason((a) => [...a, ...a]), 'shot_count'); assert.equal(reason((a) => { a[0].d = 1; }), 'bad_input'); assert.equal(replay(null, cfg, stages).ok, false); assert.equal(replay([null], cfg, stages).ok, false);
});

test('練習コース: どの仕掛けでもシュートは有限時間で終わり、異常値が出ない', async () => {
  const { courses } = await import('../shared/courses.js'); assert.equal(courses.length, 13); let k = 3; const rnd = () => ((k = (k * 48271) % 2147483647) / 2147483647);
  for (const c of courses) { assert.equal(c.stages.length, 4); for (let n = 0; n < 400; n++) { const g = new GameCore(cfg, c.stages, n % 4); g.tick = Math.floor(rnd() * 5000); const { path } = fly(g, inp((rnd() - 0.5) * 12, rnd() * 8 - 1, rnd() - 0.5, rnd(), rnd())); assert.ok(path.length <= cfg.shotEnd.maxSec * hz + 1, c.id); for (const p of path) assert.ok(Number.isFinite(p.x + p.y + p.z) && Math.abs(p.vx) + Math.abs(p.vy) + Math.abs(p.vz) < 150, c.id); } }
});
test('練習コース: 風で流れ、ワープで移り、動くパネルに当たる', async () => {
  const { courses } = await import('../shared/courses.js'), st = (id) => courses.find((c) => c.id === id).stages;
  assert.ok(fly(new GameCore(cfg, st('wind'), 1), inp(0, 2)).path.find((p) => p.z < 0.5).x > 0.4);
  assert.ok(fly(new GameCore(cfg, st('warp'), 1), inp(0, 1.6)).ev.some((e) => e.type === 'warp'));
  const g = new GameCore(cfg, st('panels'), 1); g.tick = 90; assert.notEqual(g.panelX(4), 0);
});
