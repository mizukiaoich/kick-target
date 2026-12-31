// 本番と同じ球数で通しプレイし、クリアできる割合を調べる。使い方: node scripts/courses-clear.mjs コース番号 試行数 [狙いの誤差m(上手な人=0.2)]
import { gameConfig as cfg } from '../shared/gameConfig.js';
import { stages as base } from '../shared/stageConfig.js';
import { courses } from '../shared/courses.js';
import { GameCore, quantizeInput, replay } from '../shared/core.js';
const list = [{ id: 'いまのコース', stages: base }, ...courses], c = list[+process.argv[2]], N = +process.argv[3] || 20;
let seed = 5; const rnd = () => ((seed = (seed * 48271) % 2147483647) / 2147483647), gauss = () => rnd() + rnd() + rnd() + rnd() + rnd() + rnd() - 3;
const grid = []; for (let x = -4.6; x <= 4.6; x += 0.31) for (let y = 0.2; y <= 4.4; y += 0.3) for (const k of [0, -0.2, 0.2]) grid.push([x, y, k]);
const q = (x, y, k) => quantizeInput({ x, y, c: k, l: 0.5, q: 0.5, d: 150 }, cfg);
function play(err, from) {
  const g = new GameCore(cfg, c.stages, from);
  while (!g.finished) {
    if (g.status === 'stageClear') g.nextStage();
    let best = null, s = -1, at = 0;
    for (let w = 0; w < 2; w++) { const t = g.tick + 30 + Math.floor(rnd() * 200); // 2つのタイミングを見比べる
      for (const [x, y, k] of grid) { const h = new GameCore(cfg, c.stages, g.stageIndex); h.tick = t; h.panels = [...g.panels]; h.balls = 5; h.shoot(q(x, y, k)); h.runShot(); const v = h.total + rnd() * 0.5; if (v > s) { s = v; best = [x, y, k]; at = t; } } }
    g.tick = at; g.shoot(q(best[0] + gauss() * err, best[1] + gauss() * err, best[2] + gauss() * err * 0.08)); g.runShot();
  }
  if (from === 0) { const r = replay(g.shots, cfg, c.stages); if (!r.ok || r.clearedAll !== (g.status === 'gameClear')) throw new Error('再計算と不一致'); }
  return g;
}
const errs = process.argv[4] ? [+process.argv[4]] : [0, 0.1, 0.2];
console.log(c.id.padEnd(8), errs.map((e) => { let k = 0; const end = [0, 0, 0, 0]; for (let i = 0; i < N; i++) { const g = play(e, 0); if (g.status === 'gameClear') k++; else end[g.stageIndex]++; } return `誤差${e}: 全クリア ${Math.round(100 * k / N)}% (終了ステージ ${end})`; }).join(' | '));
