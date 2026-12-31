// 仕掛けコースの確認: 全パネルに当てる方法があるかと、難しさの目安
import { gameConfig as cfg } from '../shared/gameConfig.js';
import { stages as base } from '../shared/stageConfig.js';
import { courses } from '../shared/courses.js';
import { GameCore, quantizeInput } from '../shared/core.js';
let seed = 11; const rnd = () => ((seed = (seed * 48271) % 2147483647) / 2147483647), gauss = () => rnd() + rnd() + rnd() + rnd() + rnd() + rnd() - 3;
const grid = []; for (let x = -4.6; x <= 4.6; x += 0.31) for (let y = 0.2; y <= 4.4; y += 0.42) for (const c of [0, -0.2, 0.2]) grid.push([x, y, c]);
const shot = (st, n, t, panels, x, y, c, l = 0.5) => { const g = new GameCore(cfg, st, n); g.tick = t; if (panels) g.panels = [...panels]; g.balls = 5; g.shoot(quantizeInput({ x, y, c, l, q: l, d: 150 }, cfg)); g.runShot(); return g; };
const err = Number(process.argv[2] || 0.35), games = Number(process.argv[3] || 12);
for (const c of [{ id: 'いまのコース', stages: base }, ...courses]) {
  const missing = [];
  c.stages.forEach((_, n) => { const left = new Set([...Array(9).keys()]); for (let t = 0; t < 2400 && left.size; t += 97) for (const [x, y, k] of grid) { const g = shot(c.stages, n, t, null, x, y, k, t % 2 ? 0.8 : 0.4); for (const i of [...left]) if (!g.panels[i]) left.delete(i); if (!left.size) break; } if (left.size) missing.push(`S${n + 1}:${[...left].map((i) => i + 1)}`); });
  const avg = c.stages.map((_, n) => { let used = 0; for (let k = 0; k < games; k++) { const g = new GameCore(cfg, c.stages, n); g.balls = 40; while (g.remaining && g.balls) { const t = g.tick + 30 + Math.floor(rnd() * 200); let best = null, s = -1; for (const [x, y, k2] of grid) { const v = 9 - g.panels.filter((p) => !p).length - shot(c.stages, n, t, g.panels, x, y, k2).remaining + rnd() * 0.5; if (v > s) { s = v; best = [x, y, k2]; } } g.tick = t; g.shoot(quantizeInput({ x: best[0] + gauss() * err, y: best[1] + gauss() * err, c: best[2] + gauss() * err * 0.08, l: 0.5, q: 0.5, d: 150 }, cfg)); g.runShot(); used++; } } return (used / games).toFixed(1); });
  console.log(`${c.id.padEnd(8)} クリアに使う球 ${avg.join(' / ')}  ${missing.length ? '届かない: ' + missing : '全パネル到達可'}`);
}
