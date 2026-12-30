// ゲームルールと物理の調整値。端末とサーバーの両方がこのファイルを使う。
// 注意: ここの数値はすべて本作用の仮の調整値で、原作の確認済みの値ではない。
// このファイルか stageConfig.js か core.js を変えたら rulesVersion を必ず上げること。
// (古いルールで遊んだ送信待ち記録を、サーバーが新ルールで誤判定しないため)
export const gameConfig = {
  gameVersion: '1.0.0',
  rulesVersion: '3',

  balls: {
    initial: 10,        // STAGE 1 開始時
    refillPerClear: 5,  // ステージクリア時の補充
  },

  // 座標: x=左右 / y=高さ / z=奥行き。ゴール面が z=0、手前が +
  ball: { radius: 0.28, startZ: 11 },

  goal: { halfWidth: 2.96, height: 3.86, depth: 1.6, postRadius: 0.08 },

  panel: {
    cols: 3, rows: 3,
    width: 1.72, height: 1.08, thickness: 0.14,
    gap: 0.16,          // パネル同士のすき間。広げるほど同時破壊が難しくなる
    bottom: 0.2,        // 最下段の下端の高さ
  },

  physics: {
    hz: 120,
    gravity: 9.8,
    airDrag: 0.12,        // 速度に比例する空気抵抗 (1/秒)
    spinDecay: 0.25,      // 回転の減衰 (1/秒)
    groundBounce: 0.5,
    groundMinBounce: 0.9, // これより遅い落下は弾まない (m/秒)
    groundFriction: 3.2,  // 転がり減速 (m/秒^2)
    postBounce: 0.62,
    obstacleBounce: 0.66,
    spinAfterHit: 0.35,   // 何かに当たった後に残る回転の割合
    panelSpeedKeep: 0.94, // パネル1枚を割った後に残る速度の割合
    panelDeflect: 0.1,    // パネルを割ったときの向きの変わりやすさ
    netKeep: 0.12,        // ネットに当たった後に残る速度の割合
  },

  // フリック(端末側で正規化済み)から弾道への変換
  shot: {
    minSpeed: 12, maxSpeed: 22,
    speedFromLength: 5,     // フリックの長さが初速に与える量
    speedFromQuickness: 5,  // フリックの速さが初速に与える量
    maxAimX: 7, maxAimY: 7,
    curveBulge: 7.5,        // 軌跡の曲がりが弾道のふくらみ(m)になる倍率
    maxBulge: 2.8,
    curveCompensation: 1,   // 1でフリックの終点側へ曲がって戻る / 0で外へ流れる
  },

  shotEnd: {
    stopSpeed: 0.35,
    afterNetSec: 0.55,  // ネットに入った後、次の球までの待ち
    maxSec: 6,          // 念のための上限
    bounds: { x: 7.5, yMax: 11, yMin: -1, zMin: -5, zMax: 12.6 },
  },

  // サーバー側の検証
  validation: {
    minTicksBetweenShots: 24, // 球の再配置にかかる最短時間 (1/120秒単位)
    minFlickMs: 15,
    maxFlickMs: 4000,
    maxTick: 120 * 60 * 60 * 12,
  },
};
