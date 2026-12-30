import * as THREE from 'three';
import { netTexture } from './textures.js';

export class Goal {
  constructor(cfg) {
    const { halfWidth: W, height: H, depth: D, postRadius: R } = cfg.goal;
    this.cfg = cfg.goal; this.group = new THREE.Group(); this.wave = null;
    const white = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.35 });
    const bar = (len, r, x, y, z, axis) => {
      const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 6, 14), white);
      if (axis === 'x') m.rotation.z = Math.PI / 2; if (axis === 'z') m.rotation.x = Math.PI / 2;
      m.position.set(x, y, z); m.castShadow = true; this.group.add(m);
    };
    for (const s of [-1, 1]) {
      bar(H + R, R, s * (W + R), (H + R) / 2, 0, 'y'); bar(D, R * 0.5, s * (W + R), H + R, -D / 2, 'z');
      bar(H, R * 0.5, s * (W + R), H / 2, -D, 'y'); bar(D, R * 0.5, s * (W + R), R * 0.5, -D / 2, 'z');
    }
    bar(2 * (W + R), R, 0, H + R, 0, 'x'); bar(2 * W, R * 0.5, 0, H + R, -D, 'x');

    const cell = 0.24;
    const net = (w, h, sx, sy) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h, sx, sy), new THREE.MeshBasicMaterial({ map: netTexture(w / cell, h / cell), transparent: true, opacity: 0.82, side: THREE.DoubleSide, depthWrite: false }));
      this.group.add(m); return m;
    };
    this.back = net(2 * W, H, 24, 16); this.back.position.set(0, H / 2, -D);
    for (const s of [-1, 1]) { const n = net(D, H, 1, 1); n.rotation.y = Math.PI / 2; n.position.set(s * W, H / 2, -D / 2); }
    const top = net(2 * W, D, 1, 1); top.rotation.x = Math.PI / 2; top.position.set(0, H, -D / 2);
    // ゴールの中を少し暗くして奥行きを見せる
    const dark = new THREE.Mesh(new THREE.PlaneGeometry(2 * W, H), new THREE.MeshBasicMaterial({ color: '#0b3a2c', transparent: true, opacity: 0.2, depthWrite: false }));
    dark.position.set(0, H / 2, -D - 0.45); this.group.add(dark);
  }
  hit(x, y, speed) { this.wave = { x, y: y - this.cfg.height / 2, a: Math.min(speed * 0.055, 0.95), t: 0 }; }
  update(dt) {
    const w = this.wave; if (!w) return;
    w.t += dt;
    const p = this.back.geometry.attributes.position, amp = w.a * Math.exp(-w.t * 3.6) * Math.cos(w.t * 11);
    const end = w.t > 1.6;
    for (let i = 0; i < p.count; i++) {
      const dx = p.getX(i) - w.x, dy = p.getY(i) - w.y;
      const edge = 1 - Math.pow(Math.abs(p.getX(i)) / this.cfg.halfWidth, 6);
      p.setZ(i, end ? 0 : -amp * edge * Math.exp(-(dx * dx + dy * dy) / 1.3));
    }
    p.needsUpdate = true; if (end) this.wave = null;
  }
}
