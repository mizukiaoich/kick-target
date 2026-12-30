import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeFlick } from '../src/input/flickMath.js';
import { checkNickname } from '../shared/nickname.js';
const view = { pxPerMeter: 57, baseOffset: 263, goalHeight: 3.86 };
const path = (dx, dy, { ms = 160, bow = 0, n = 12, hold = 0, noise = 0 } = {}) => Array.from({ length: n + 1 }, (_, i) => { const k = i / n, b = 4 * k * (1 - k) * bow, L = Math.hypot(dx, dy); return { x: 200 + dx * k + (dy / L) * b + noise * Math.sin(i * 9), y: 690 - dy * k + (dx / L) * b, t: 1000 + (i ? hold : 0) + ms * k }; });
test('左右・上下の方向と長さが狙いに反映される', () => { const l = analyzeFlick(path(-60, 230), view), r = analyzeFlick(path(60, 230), view); assert.ok(l.x < -1 && r.x > 1 && Math.abs(l.x + r.x) < 1e-9); assert.ok(analyzeFlick(path(0, 280), view).y > analyzeFlick(path(0, 200), view).y); });
test('短い・下向き・真横の操作は無効', () => { assert.equal(analyzeFlick(path(0, 12), view), null); assert.equal(analyzeFlick(path(0, -200), view), null); assert.equal(analyzeFlick(path(200, 2), view), null); });
test('同じ長さなら速いフリックほど速さの値が大きい', () => { assert.ok(analyzeFlick(path(0, 250, { ms: 90 }), view).q > analyzeFlick(path(0, 250, { ms: 500 }), view).q); });
test('曲線の向きと強さ、手ぶれの無視', () => { const a = analyzeFlick(path(0, 250, { bow: 30 }), view).c, b = analyzeFlick(path(0, 250, { bow: 60 }), view).c, c = analyzeFlick(path(0, 250, { bow: -30 }), view).c; assert.ok(a > 0 && b > a && Math.abs(a + c) < 1e-6); assert.equal(analyzeFlick(path(0, 250, { noise: 2 }), view).c, 0); });
test('押さえたまま待っても速さは動き出しから測る', () => { const a = analyzeFlick(path(0, 250), view), b = analyzeFlick(path(0, 250, { hold: 2000 }), view); assert.ok(Math.abs(a.q - b.q) < 0.12); });
test('中段と上段に当たる指の幅が広い。高さは長さとともに必ず上がる', () => {
  const px = [0, 0, 0]; let prev = -99;
  for (let up = 60; up < 460; up++) { const y = analyzeFlick(path(0, up), view).y; assert.ok(y > prev); prev = y; for (let r = 0; r < 3; r++) if (Math.abs(y - (0.74 + r * 1.24)) < 0.54) px[r]++; }
  assert.ok(px[1] >= 52, `mid ${px[1]}`); assert.ok(px[2] >= 55, `top ${px[2]}`);
  assert.ok(analyzeFlick(path(0, 440), view).y > 4.2, '長すぎれば枠を越える');
});
test('ニックネームの検査', () => { for (const n of ['たろう', 'Yoshito', 'ﾀﾛｳ99', '山田太郎', 'ころすけ']) assert.ok(checkNickname(n).ok, n); for (const n of ['a', 'あ'.repeat(13), '<b>x</b>', '死ね', 'シネ', 'F u c k', 'fuck1', '  ', null, 5]) assert.equal(checkNickname(n).ok, false, String(n)); });
