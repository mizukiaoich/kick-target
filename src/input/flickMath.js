import { viewConfig } from '../config/viewConfig.js';
import { gameConfig } from '../../shared/gameConfig.js';

const P = gameConfig.panel;
const TOP = P.bottom + P.height * 2.5 + P.gap * 2; // 上段の中心の高さ
const MID = P.bottom + P.height * 1.5 + P.gap; // 中段の中心の高さ
// 中段の近くほど変化をゆるめる。範囲の端では元の高さとなめらかにつながる
export function assistHeight(y, f = viewConfig.flick) {
  const d = y - MID, R = f.midAssistRange;
  const v = Math.abs(d) >= R ? y : MID + d * (f.midAssist + (1 - f.midAssist) * (d / R) ** 2);
  return v > TOP ? TOP + (v - TOP) * f.topAssist : v; // 長くはらいすぎても、すぐにはバーを越えない
}

// 指の軌跡(画面px)をシュート入力へ変換する純粋関数。
// view: { pxPerMeter: ゴール面での1mのpx, baseOffset: ボールからゴール下端までのpx, goalHeight }
export function analyzeFlick(points, view, f = viewConfig.flick) {
  // ボールを押さえたまま待ってから動かした場合は、動き出した所から測る
  let from = 0, held = false;
  for (let i = 1; i < points.length; i++) {
    const p = points[i - 1];
    if (points[i].t - p.t > f.maxSampleGapMs && Math.hypot(p.x - points[0].x, p.y - points[0].y) < 12) { from = i - 1; held = true; }
  }
  const pts = points.slice(from);
  if (pts.length < 2) return null;
  const a = pts[0], b = pts[pts.length - 1];
  const dx = b.x - a.x, up = a.y - b.y;
  const chord = Math.hypot(dx, up);
  const ref = view.baseOffset + view.goalHeight * view.pxPerMeter;
  const length = (chord * f.gain) / ref;
  if (length < f.minLength || up <= chord * 0.12) return null; // 短すぎる・ほぼ真横・下向き

  // 弦と軌跡に挟まれた面積から曲がりを測る(1点の手ぶれに強い)。右へふくらむと正
  let area = 0;
  for (let i = 1; i < pts.length; i++) {
    const p = pts[i - 1], q = pts[i];
    area += ((p.x - a.x) * (a.y - q.y) - (q.x - a.x) * (a.y - p.y)) / 2;
  }
  let c = (1.5 * area) / (chord * chord);
  c = Math.abs(c) < f.curveDeadZone ? 0 : c - Math.sign(c) * f.curveDeadZone;

  const start = held ? pts[1].t - 16 : pts[0].t;
  const ms = Math.max(b.t - start, 16);
  const quick = length / (ms / 1000);
  const rawY = (up * f.gain - view.baseOffset) / view.pxPerMeter, y = assistHeight(rawY, f);
  // 高さを直した分だけ左右も合わせ、フリックした方向からずれないようにする
  const along = (y * view.pxPerMeter + view.baseOffset) / (up * f.gain);
  return {
    x: ((dx * f.gain) / view.pxPerMeter) * along,
    y,
    c,
    l: Math.min(length / f.fullLength, 1),
    q: Math.min(Math.max((quick - f.slowest) / (f.fastest - f.slowest), 0), 1),
    d: ms,
  };
}
