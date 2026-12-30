// 4ステージの固定配置(本作オリジナル。原作の配置の再現ではない)。
// type: dummy = 縦のカプセル形の練習人形 / board = 箱形のボード
// move: { range: 中心から左右への移動幅(m), speed: 一定速度(m/秒), phase: 開始位置 0〜1 }
export const stages = [
  { name: 'STAGE 1', note: '障害物なし', obstacles: [] },
  {
    name: 'STAGE 2', note: '固定の障害物',
    obstacles: [
      { type: 'dummy', x: -1.15, z: 4.4, radius: 0.36, height: 1.9 },
      { type: 'dummy', x: 1.15, z: 4.4, radius: 0.36, height: 1.9 },
    ],
  },
  {
    name: 'STAGE 3', note: '動く障害物に注意',
    obstacles: [
      { type: 'dummy', x: 0, z: 3.6, radius: 0.36, height: 2.1 },
      { type: 'dummy', x: 0, z: 6, radius: 0.34, height: 1.7, move: { range: 1.5, speed: 1.1, phase: 0 } },
    ],
  },
  {
    name: 'STAGE 4', note: 'タイミングとカーブで攻略',
    obstacles: [
      { type: 'board', x: -1.35, y: 2.5, z: 3.2, w: 1.3, h: 0.8, d: 0.18, pole: true },
      { type: 'board', x: 1.35, y: 2.5, z: 3.2, w: 1.3, h: 0.8, d: 0.18, pole: true },
      { type: 'dummy', x: 0, z: 4.6, radius: 0.34, height: 1.8, move: { range: 1.6, speed: 1.3, phase: 0.25 } },
      { type: 'dummy', x: 0, z: 6.6, radius: 0.32, height: 1.45, move: { range: 1.3, speed: 1.0, phase: 0.75 } },
    ],
  },
];
