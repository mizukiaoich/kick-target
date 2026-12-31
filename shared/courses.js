// 仕掛けつきコース。タイトルの「練習」で遊ぶ。ランキングには使わない。
// ステージに付けられる仕掛け:
//   wind: 横風(m/秒^2、正で右) / gravity, aimGravity, speedScale: 重力と飛び方 / ballRadius: ボールの半径
//   panelScaleX, panelMove{range,speed,rows}: 動くパネル
//   見た目と操作だけ: mirror(左右逆転) flip(上下逆転) light{radius,speed}(ナイター) fog{gap}(霧) moon(月面の景色)
// 障害物: dummy, board(move.axis='y'で上下), spinner(回転バー), plate(はね返り板), warp(ワープの輪), glass:true(透明な壁)
const dummy = (x, z, height = 1.9, move) => ({ type: 'dummy', x, z, radius: 0.35, height, ...(move && { move }) });
const board = (x, y, z, w, h, move) => ({ type: 'board', x, y, z, w, h, d: 0.18, ...(move && { move }) });
const side = (range, speed, phase = 0) => ({ range, speed, phase });
const lift = (range, speed, phase = 0) => ({ range, speed, phase, axis: 'y' });

// 四角い穴の開いた透明な壁。穴の左右・上・下の板に分けて作る
function holeWall(z, holes, { w = 6.4, h = 3.1, move } = {}) {
  const out = [], put = (x0, x1, y0, y1) => { if (x1 - x0 > 0.01 && y1 - y0 > 0.01) out.push({ ...board((x0 + x1) / 2, (y0 + y1) / 2, z, x1 - x0, y1 - y0, move), glass: true }); };
  let left = -w / 2;
  for (const o of holes) { const a = o.x - o.w / 2, b = o.x + o.w / 2; put(left, a, 0, h); put(a, b, 0, o.y - o.h / 2); put(a, b, o.y + o.h / 2, h); left = b; }
  put(left, w / 2, 0, h); return out;
}
const warp = (x, y, z, to, color, radius = 0.72) => ({ type: 'warp', x, y, z, radius, to, color });
const plate = (x, z, nx, nz, w = 2.4) => ({ type: 'plate', x, y: 1.6, z, nx, nz, w, h: 3.2, d: 0.16 });

const course = (id, name, about, s2, s3, s4) => ({
  id, name, about,
  stages: [{ note: '肩ならし' }, s2, s3, s4].map((s, i) => ({ obstacles: [], ...s, name: `STAGE ${i + 1}` })),
});

export const courses = [
  course('wind', '強風', '横風で流される。風上をねらおう',
    { note: '右向きの風', wind: 4 },
    { note: '左向きの強い風', wind: -6, obstacles: [dummy(0, 4, 1.5)] },
    { note: '右向きの突風', wind: 9, obstacles: [dummy(0, 5, 1.7, side(1.4, 1.1)), board(-1.4, 2.5, 3.2, 1.2, 0.7)] }),
  course('panels', '動くパネル', 'パネルが左右に動く',
    { note: 'いっしょに動く', panelScaleX: 0.72, panelMove: { range: 0.8, speed: 0.6 } },
    { note: '段ごとに逆へ動く', panelScaleX: 0.72, panelMove: { range: 0.85, speed: 0.8, rows: [0, 0.5, 0] } },
    { note: 'ばらばらに動く', panelScaleX: 0.72, panelMove: { range: 0.9, speed: 1.1, rows: [0, 0.33, 0.66] }, obstacles: [dummy(0, 4.5)] }),
  course('mirror', '左右逆転', '右へはらうと左へ飛ぶ',
    { note: '右へはらうと左へ', mirror: true },
    { note: 'カーブも逆', mirror: true, obstacles: [dummy(-1.1, 4.4), dummy(1.1, 4.4)] },
    { note: '動く相手をよけろ', mirror: true, obstacles: [dummy(0, 3.6, 2.1), dummy(0, 6, 1.6, side(1.4, 1))] }),
  course('flip', '上下逆転', '世界がさかさま。下へはらって蹴る',
    { note: '下へはらって蹴る', flip: true },
    { note: 'さかさまの障害物', flip: true, obstacles: [dummy(-1.1, 4.4), dummy(1.1, 4.4)] },
    { note: 'さかさまで動く', flip: true, obstacles: [dummy(0, 3.6, 2.1), dummy(0, 6, 1.6, side(1.4, 1))] }),
  course('night', 'ナイター', 'ライトの当たる所だけ見える',
    { note: 'ゆっくり動くライト', light: { radius: 1.7, speed: 0.13 } },
    { note: '小さいライト', light: { radius: 1.25, speed: 0.17 }, obstacles: [dummy(0, 4)] },
    { note: 'すばやいライト', light: { radius: 1.1, speed: 0.26 }, obstacles: [dummy(-1.1, 4.4), dummy(1.1, 4.4)] }),
  course('fog', '霧', 'ゴールが見えたり隠れたりする',
    { note: '霧が流れてくる', fog: { gap: 0.6, period: 5 } },
    { note: '濃い霧', fog: { gap: 0.45, period: 5.5 }, obstacles: [dummy(-1.15, 4.4), dummy(1.15, 4.4)] },
    { note: 'ほとんど見えない', fog: { gap: 0.32, period: 6 }, obstacles: [dummy(0, 4.6, 1.8, side(1.5, 1))] }),
  course('moon', '月面', '重力が弱く、ふわっと高く飛ぶ',
    { note: '低めをねらおう', moon: true, gravity: 2.6, aimGravity: 4.2, speedScale: 0.72 },
    { note: 'もっと軽い', moon: true, gravity: 1.6, aimGravity: 3.6, speedScale: 0.7, obstacles: [dummy(0, 5.5, 1.3)] },
    { note: 'ふわふわ攻略', moon: true, gravity: 1.6, aimGravity: 3.6, speedScale: 0.66, obstacles: [dummy(-1.2, 4, 1.9), dummy(1.2, 4, 1.9), dummy(0, 6.2, 1.5, side(1.2, 0.8))] }),
  course('ball', '巨大ボールと豆ボール', 'ステージごとに大きさが変わる',
    { note: '巨大ボール', ballRadius: 0.57 },
    { note: '豆ボール', ballRadius: 0.2 },
    { note: '巨大ボールで突破', ballRadius: 0.57, obstacles: [dummy(-1.7, 4.2, 1.5), dummy(1.7, 4.2, 1.5), dummy(0, 6, 1.1, side(1.3, 0.9))] }),
  course('spinner', '回転バー', '回る棒のすき間を抜ける',
    { note: 'ゆっくり回る棒', obstacles: [{ type: 'spinner', x: 0, y: 1.9, z: 3, length: 3.6, radius: 0.13, spin: 0.16 }] },
    { note: '2本の棒', obstacles: [{ type: 'spinner', x: -1.4, y: 1.8, z: 3, length: 2.1, radius: 0.12, spin: 0.24 }, { type: 'spinner', x: 1.4, y: 1.8, z: 3, length: 2.1, radius: 0.12, spin: -0.24 }] },
    { note: '十字の棒', obstacles: [{ type: 'spinner', x: 0, y: 1.9, z: 3, length: 3.6, radius: 0.13, spin: 0.2 }, { type: 'spinner', x: 0, y: 1.9, z: 3, length: 3.6, radius: 0.13, spin: 0.2, phase: 0.25 }] }),
  course('hole', '穴あき壁', '穴を通さないと届かない',
    { note: '大きな穴', obstacles: holeWall(5, [{ x: 0, y: 1.6, w: 2.8, h: 2 }]) },
    { note: '2つの穴', obstacles: holeWall(5, [{ x: -1.1, y: 1.65, w: 1.95, h: 2.2 }, { x: 1.1, y: 1.65, w: 1.95, h: 2.2 }]) },
    { note: '動く穴', obstacles: holeWall(4.6, [{ x: 0, y: 1.65, w: 2.7, h: 2.2 }], { w: 9, move: side(1.2, 0.8) }) }),
  course('bounce', 'はね返り板', 'わざと当てて角度を変える',
    { note: '左右の板が使える', obstacles: [plate(-2.5, 3.8, 1, 0.22), plate(2.5, 3.8, -1, 0.22), dummy(0, 3.2, 1.6)] },
    { note: '正面はふさがれた', obstacles: [plate(-2.5, 4.4, 1, 0.22), plate(2.5, 4.4, -1, 0.22), { ...board(0, 0.6, 3.4, 0.9, 1.2), glass: true }] },
    { note: '動く壁と板', obstacles: [plate(-2.5, 4.4, 1, 0.22), plate(2.5, 4.4, -1, 0.22), { ...board(0, 0.7, 3, 1.1, 1.4, side(1, 0.8)), glass: true }] }),
  course('lift', 'エレベーター', 'ボードが上下に動く',
    { note: '上下に動くボード', obstacles: [board(-1.3, 1.7, 3.4, 1.4, 0.6, lift(1.1, 0.8)), board(1.3, 1.7, 3.4, 1.4, 0.6, lift(1.1, 0.8, 0.5))] },
    { note: '3台のエレベーター', obstacles: [-1.7, 0, 1.7].map((x, i) => board(x, 1.8, 3.2, 1.05, 0.55, lift(1.2, 0.9, i / 3))) },
    { note: '横にも注意', obstacles: [...[-1.7, 0, 1.7].map((x, i) => board(x, 1.8, 2.8, 1.05, 0.55, lift(1.2, 1.2, i * 0.4))), dummy(0, 5.6, 1.2, side(1.3, 1))] }),
  course('warp', 'ワープ', '輪に入ると、同じ色の輪から出る',
    { note: '青に入ると青から出る', obstacles: [warp(0, 1.5, 6.5, { x: 0, y: 2.6, z: 3 }, '#2fb7ff', 0.62)] },
    { note: '左右が入れかわる', obstacles: [warp(-1.1, 1.5, 6.5, { x: 1.5, y: 1.6, z: 3 }, '#2fb7ff', 0.62), warp(1.1, 1.5, 6.5, { x: -1.5, y: 1.6, z: 3 }, '#ff5fb0', 0.62), dummy(0, 4.4, 2)] },
    { note: '壁の向こうへワープ', obstacles: [{ ...board(0, 1.45, 4.6, 5.2, 2.9), glass: true }, warp(-1.15, 1.4, 6.6, { x: -1, y: 1.4, z: 3.4 }, '#2fb7ff', 0.66), warp(1.15, 1.4, 6.6, { x: 1, y: 1.4, z: 3.4 }, '#ff5fb0', 0.66), warp(0, 2.5, 6.6, { x: 0, y: 2.3, z: 3.4 }, '#ffd02e', 0.6)] }),
];
