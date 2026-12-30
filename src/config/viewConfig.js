// 見た目と操作感の調整値。ここを変えても勝敗の計算(サーバー検証)には影響しない。
export const viewConfig = {
  flick: {
    gain: 1.55,           // 指の移動を何倍に伸ばして狙いにするか。大きいほど小さな動きで届く
    // 高さの補助: 中段の中心付近では、指の長さの違いによる高さの変化をゆるめる
    midAssist: 0.68,      // 1で補助なし。小さいほど中段に当てやすい(下げすぎると上段が難しくなる)
    midAssistRange: 1.9,  // 補助が効く範囲(中段の中心からの上下 m)
    topAssist: 0.45,      // 上段の中心より上での高さの変化。1で補助なし。小さいほどバーを越えにくい
    grabRadius: 2.1,      // ボール半径の何倍の範囲から操作を始められるか
    minGrabPx: 56,
    minLength: 0.09,      // これより短い操作は誤タッチとみなす(ゴール上端までの距離を1とする)
    maxSampleGapMs: 220,  // ボールを押さえたままこれ以上待ったら、動き出しから測り直す
    curveDeadZone: 0.03,  // これ以下の曲がりは手ぶれとして無視
    slowest: 0.78, fastest: 5.8, // 速さ0〜1の基準(ゴール上端までの距離/秒)
    fullLength: 1.07,     // 長さが最大とみなされる値
  },
  camera: { y: 3.2, z: 17, lookY: 0.05, minFov: 38, halfWidthAtGoal: 3.45 },
  timing: {
    stageIntro: 1.5, nextBall: 0.22, stageClear: 2.4, gameClear: 4.2, gameOver: 2.2, breakLabel: 0.95,
  },
  shards: { perPanel: 22, max: 220, life: 0.95 },
  vibration: { shoot: 12, panel: 28, obstacle: 18, stageClear: [40, 50, 80], gameClear: [60, 60, 60, 60, 180] },
  panelColors: ['#f2493d', '#ffc21f', '#1c8fe6'],
};
