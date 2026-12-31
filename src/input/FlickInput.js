import { analyzeFlick } from './flickMath.js';
import { viewConfig } from '../config/viewConfig.js';

// マウスとタッチを Pointer Events でまとめて扱う
export class FlickInput {
  constructor(el, { canShoot, getView, isFlipped, onFlick, onGrab, onInvalid }) {
    this.points = null; this.id = null;
    const pos = (e) => { const r = el.getBoundingClientRect(); const x = e.clientX - r.left, y = e.clientY - r.top; return isFlipped?.() ? { x: r.width - x, y: r.height - y, t: e.timeStamp } : { x, y, t: e.timeStamp }; };
    el.addEventListener('pointerdown', (e) => {
      if (this.id !== null || (e.pointerType === 'mouse' && e.button !== 0) || !canShoot()) return;
      const p = pos(e), v = getView();
      const grab = Math.max(v.ballRadiusPx * viewConfig.flick.grabRadius, viewConfig.flick.minGrabPx);
      if (Math.hypot(p.x - v.ballX, p.y - v.ballY) > grab) { onInvalid('far'); return; }
      this.id = e.pointerId; this.points = [p];
      try { el.setPointerCapture(e.pointerId); } catch { /* 合成イベントでは失敗してよい */ }
      onGrab(true);
    });
    el.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.id) return;
      const list = e.getCoalescedEvents?.() ?? [];
      for (const q of list.length ? list : [e]) this.points.push(pos(q));
    });
    const end = (e, cancelled) => {
      if (e.pointerId !== this.id) return;
      const pts = this.points; this.cancel(); onGrab(false);
      if (cancelled || !canShoot()) return;
      pts.push(pos(e));
      const shot = analyzeFlick(pts, getView());
      if (shot) onFlick(shot); else onInvalid('weak');
    };
    el.addEventListener('pointerup', (e) => end(e, false));
    el.addEventListener('pointercancel', (e) => end(e, true));
    el.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  cancel() { this.id = null; this.points = null; }
}
