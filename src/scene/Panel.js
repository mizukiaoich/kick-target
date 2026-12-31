import * as THREE from 'three';
import { panelFace } from './textures.js';
import { panelRects } from '../../shared/core.js';
import { viewConfig } from '../config/viewConfig.js';

const shape = (w, h, r) => {
  const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s;
};

export class Panels {
  constructor(cfg) {
    this.group = new THREE.Group(); this.rects = panelRects(cfg); this.cfg = cfg.panel; this.drop = 1;
    const { width: w, height: h, thickness: t } = cfg.panel, bev = 0.035;
    // 外寸(ふち込み)が当たり判定の箱と同じになるように作る
    const body = new THREE.ExtrudeGeometry(shape(w - bev * 2, h - bev * 2, 0.1), { depth: t - bev * 2, bevelSize: bev, bevelThickness: bev, bevelSegments: 3, curveSegments: 5 });
    body.translate(0, 0, -t / 2 + bev);
    const face = new THREE.ShapeGeometry(shape(w - bev * 2.4, h - bev * 2.4, 0.09), 5);
    const p = face.attributes.position, uv = face.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + 0.5, p.getY(i) / h + 0.5);
    this.meshes = this.rects.map((r) => {
      const col = viewConfig.panelColors[(r.index % 3 + Math.floor(r.index / 3)) % 3];
      const m = new THREE.Mesh(body, new THREE.MeshStandardMaterial({ color: col, roughness: 0.35 }));
      const map = panelFace(String(r.index + 1), col);
      const f = new THREE.Mesh(face, new THREE.MeshStandardMaterial({ map, emissiveMap: map, emissive: '#ffffff', emissiveIntensity: 0.32, roughness: 0.3 }));
      f.position.z = t / 2 + 0.004; m.add(f); m.position.set(r.x, r.y, 0); m.castShadow = true; m.userData.color = new THREE.Color(col);
      this.group.add(m); return m;
    });
    const S = viewConfig.shards, tri = new THREE.Shape(); tri.moveTo(-0.17, -0.12); tri.lineTo(0.18, -0.07); tri.lineTo(0.02, 0.17);
    const sg = new THREE.ExtrudeGeometry(tri, { depth: 0.07, bevelEnabled: false });
    this.shards = new THREE.InstancedMesh(sg, new THREE.MeshStandardMaterial({ roughness: 0.4 }), S.max);
    this.shards.frustumCulled = false; this.list = []; this.o = new THREE.Object3D();
    for (let i = 0; i < S.max; i++) this.shards.setColorAt(i, new THREE.Color('#fff'));
    this.shards.count = 0; this.group.add(this.shards);
  }
  // 動くパネル: 毎フレーム、ルール側と同じ位置に合わせる
  setShift(xOf, scaleX) { this.scaleX = scaleX; this.meshes.forEach((m, i) => { m.position.x = xOf(i); m.scale.x = m.scale.y * scaleX; }); }
  show(alive, animate) { this.meshes.forEach((m, i) => { m.visible = alive[i]; }); this.drop = animate ? 0 : 1; this.pose(); }
  pose() { this.meshes.forEach((m, i) => { const k = Math.min(Math.max(this.drop * 2.2 - i * 0.11, 0), 1), e = 1 - Math.pow(1 - k, 3); m.scale.setScalar(Math.max(e, 0.001)); m.rotation.y = (1 - e) * 1.6; }); }
  smash(ev) {
    const S = viewConfig.shards;
    for (const i of ev.indices) {
      const m = this.meshes[i], R = this.rects[i]; m.visible = false;
      for (let n = 0; n < S.perPanel && this.list.length < S.max; n++) {
        const x = m.position.x + (Math.random() - 0.5) * this.cfg.width * (this.scaleX ?? 1) * 0.9, y = R.y + (Math.random() - 0.5) * this.cfg.height * 0.9;
        const dx = x - ev.x, dy = y - ev.y, near = 1 / (0.5 + Math.hypot(dx, dy));
        this.list.push({ p: [x, y, 0], v: [dx * 4 * near + ev.vx * 0.15 + (Math.random() - 0.5) * 2, dy * 4 * near + 1.6 + Math.random() * 2.4, (Math.random() < 0.6 ? 1 : -0.7) * (1.5 + Math.random() * 4)],
          r: [Math.random() * 6, Math.random() * 6, Math.random() * 6], w: [(Math.random() - 0.5) * 18, (Math.random() - 0.5) * 18, (Math.random() - 0.5) * 18],
          s: 0.7 + Math.random() * 0.9, t: 0, c: Math.random() < 0.25 ? new THREE.Color('#fff') : m.userData.color });
      }
    }
  }
  update(dt) {
    if (this.drop < 1) { this.drop = Math.min(1, this.drop + dt * 1.3); this.pose(); }
    if (!this.list.length) { this.shards.count = 0; return; }
    const life = viewConfig.shards.life;
    this.list = this.list.filter((s) => (s.t += dt) < life);
    this.list.forEach((s, i) => {
      s.v[1] -= 11 * dt; for (let k = 0; k < 3; k++) { s.p[k] += s.v[k] * dt; s.r[k] += s.w[k] * dt; }
      if (s.p[1] < 0.05) { s.p[1] = 0.05; s.v[1] *= -0.35; s.v[0] *= 0.7; s.v[2] *= 0.7; }
      this.o.position.set(...s.p); this.o.rotation.set(...s.r); this.o.scale.setScalar(s.s * Math.min(1, (life - s.t) * 3.5)); this.o.updateMatrix();
      this.shards.setMatrixAt(i, this.o.matrix); this.shards.setColorAt(i, s.c);
    });
    this.shards.count = this.list.length; this.shards.instanceMatrix.needsUpdate = true; this.shards.instanceColor.needsUpdate = true;
  }
}
