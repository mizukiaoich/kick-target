// 難易度の目安を出す。狙いに誤差のある仮想プレイヤーで何百回も遊ばせる。
// 実際の人間の成績ではなく、数値を変えたときの相対比較用。
import { gameConfig as cfg } from '../shared/gameConfig.js';
import { stages } from '../shared/stageConfig.js';
import { GameCore, quantizeInput, replay } from '../shared/core.js';

let seed = 1;
const rnd = () => ((seed = (seed * 48271) % 2147483647) / 2147483647);
const gauss = () => rnd() + rnd() + rnd() + rnd() + rnd() + rnd() - 3; // 標準偏差およそ0.7
const { width: W, height: H, gap: G } = cfg.panel;

function sim(core, input, t) { // 盤面を写して試し撃ち
  const c = new GameCore(cfg, stages);
  c.stageIndex = core.stageIndex; c.loadStage();
  c.panels = [...core.panels]; c.tick = t; c.balls = 5;
  c.shoot(input);
  while (c.status === 'flying') c.step();
  return c.total;
}
function candidates(core) {
  const pts = core.rects.filter((r) => core.panels[r.index]).map((r) => [r.x, r.y]);
  for (const x of [-(W + G) / 2, (W + G) / 2]) for (const r of [0, 3, 6]) pts.push([x, core.rects[r].y]);
  for (const c of [0, 1, 2]) for (const s of [0, 3]) pts.push([core.rects[c].x, core.rects[s].y - (H + G) / 2]);
  for (const x of [-(W + G) / 2, (W + G) / 2]) for (const s of [0, 3]) pts.push([x, core.rects[s].y - (H + G) / 2]);
  return pts;
}
export function playGame(err, smart = true) {
  const core = new GameCore(cfg, stages);
  let wait = 30;
  while (!core.finished) {
    if (core.status === 'stageClear') { core.nextStage(); wait = 30; }
    const t = core.tick + wait + Math.floor(rnd() * 200);
    let best = null, score = -1;
    for (const [x, y] of candidates(core)) for (const c of core.obstacles.length ? [0, -0.22, 0.22] : [0]) {
      const i = quantizeInput({ x, y, c, l: 0.5, q: 0.5, d: 150 }, cfg);
      const s = (smart ? sim(core, i, t) : 1) + rnd() * 0.3;
      if (s > score) { score = s; best = { x, y, c }; }
    }
    core.tick = t;
    core.shoot(quantizeInput({ x: best.x + gauss() * err, y: best.y + gauss() * err, c: best.c + gauss() * err * 0.08, l: 0.5, q: 0.5, d: 150 }, cfg));
    while (core.status === 'flying') core.step();
    wait = 30;
  }
  return core;
}
if (process.argv[1]?.endsWith('balance.mjs')) {
  const N = Number(process.argv[2] || 60);
  for (const err of [0, 0.1, 0.2, 0.35, 0.5, 0.8]) {
    let sum = 0, clears = 0; const reach = [0, 0, 0, 0];
    for (let i = 0; i < N; i++) {
      const c = playGame(err); sum += c.total; if (c.status === 'gameClear') clears++;
      reach[c.stageIndex]++;
      const r = replay(c.shots, cfg, stages);
      if (!r.ok || r.destroyed !== c.total) throw new Error('replay mismatch ' + JSON.stringify(r));
    }
    console.log(`狙いの誤差 ${err}m: 平均 ${(sum / N).toFixed(1)}枚 / 全クリア ${(100 * clears / N).toFixed(0)}% / 終了ステージ ${reach.join(' ')}`);
  }
}
