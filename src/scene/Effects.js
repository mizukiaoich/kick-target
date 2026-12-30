import * as THREE from 'three';
const MAX = 260;
export class Effects {
  constructor() {
    this.group = new THREE.Group(); this.o = new THREE.Object3D(); this.bits = [];
    this.mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.17, 0.1), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), MAX);
    for (let i = 0; i < MAX; i++) this.mesh.setColorAt(i, new THREE.Color('#fff'));
    this.mesh.count = 0; this.mesh.frustumCulled = false;
    this.rings = Array.from({ length: 5 }, () => { const m = new THREE.Mesh(new THREE.RingGeometry(0.75, 1, 36), new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: 0, depthWrite: false })); m.visible = false; this.group.add(m); return { m, t: 1 }; });
    this.group.add(this.mesh); this.next = 0; this.party = 0;
  }
  ring(x, y, z, size = 1.4, color = '#ffffff') { const r = this.rings[this.next++ % this.rings.length]; r.t = 0; r.size = size; r.m.position.set(x, y, z); r.m.material.color.set(color); r.m.visible = true; }
  celebrate(sec) { this.party = sec; }
  clear() { this.party = 0; this.bits = []; }
  update(dt) {
    for (const r of this.rings) if (r.m.visible) { r.t += dt * 3.2; r.m.scale.setScalar(0.3 + r.t * r.size); r.m.material.opacity = Math.max(0, 0.85 * (1 - r.t)); if (r.t >= 1) r.m.visible = false; }
    if (this.party > 0) {
      this.party -= dt;
      const cols = ['#ffd02e', '#ff7a1a', '#f2493d', '#1c8fe6', '#ffffff', '#7a3fd0'];
      for (let i = 0; i < 4 && this.bits.length < MAX; i++) this.bits.push({ p: [(Math.random() - 0.5) * 9, 6.5 + Math.random(), 1 + Math.random() * 6], v: [(Math.random() - 0.5) * 1.2, -1.6 - Math.random() * 1.5, 0], a: Math.random() * 6, w: 4 + Math.random() * 8, c: new THREE.Color(cols[(Math.random() * 6) | 0]) });
    }
    if (!this.bits.length) { this.mesh.count = 0; return; }
    this.bits = this.bits.filter((b) => b.p[1] > 0);
    this.bits.forEach((b, i) => { b.a += b.w * dt; b.p[0] += (b.v[0] + Math.sin(b.a * 0.5)) * dt; b.p[1] += b.v[1] * dt; this.o.position.set(...b.p); this.o.rotation.set(b.a, b.a * 0.7, b.a * 0.3); this.o.updateMatrix(); this.mesh.setMatrixAt(i, this.o.matrix); this.mesh.setColorAt(i, b.c); });
    this.mesh.count = this.bits.length; this.mesh.instanceMatrix.needsUpdate = true; this.mesh.instanceColor.needsUpdate = true;
  }
}
