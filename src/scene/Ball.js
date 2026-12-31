import * as THREE from 'three';
import { ballTexture, blobTexture } from './textures.js';

const TRAIL = 12;
export class Ball {
  constructor(cfg) {
    this.r = this.r0 = cfg.ball.radius; this.home = [0, this.r, cfg.ball.startZ];
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(this.r, 40, 28), new THREE.MeshStandardMaterial({ map: ballTexture(), roughness: 0.42 }));
    this.mesh.castShadow = true;
    this.shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: blobTexture(), transparent: true, depthWrite: false }));
    this.shadow.rotation.x = -Math.PI / 2;
    // 通ってきた跡だけを薄く残す(先の軌道は表示しない)
    this.trail = new THREE.InstancedMesh(new THREE.SphereGeometry(this.r * 0.8, 12, 8), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.16, depthWrite: false }), TRAIL);
    this.trail.frustumCulled = false; this.past = [];
    this.group = new THREE.Group(); this.group.add(this.mesh, this.shadow, this.trail);
    this.tmp = new THREE.Object3D(); this.axis = new THREE.Vector3(); this.pop = 1; this.held = false;
    this.reset();
  }
  setRadius(r) { this.r = r; this.home[1] = r; }
  reset() { this.mesh.position.set(...this.home); this.mesh.quaternion.identity(); this.mesh.rotation.set(0.35, 0.5, 0.1); this.past = []; this.pop = 0; this.mesh.visible = this.shadow.visible = true; this.place(); }
  titlePose(near) { this.reset(); if (near) { this.mesh.position.z = 6.4; this.mesh.position.x = 0.9; this.place(); } }
  hide() { this.mesh.visible = this.shadow.visible = false; this.past = []; this.place(); }
  follow(b, dt) {
    this.mesh.position.set(b.x, b.y, b.z);
    this.axis.set(b.vz, b.spin * 14, -b.vx);
    const w = this.axis.length();
    if (w > 0.01) { this.axis.divideScalar(w); this.mesh.rotateOnWorldAxis(this.axis, Math.min(w / this.r, 26) * dt); }
    this.past.unshift([b.x, b.y, b.z]); if (this.past.length > TRAIL) this.past.pop();
    this.place();
  }
  update(dt) {
    if (this.pop < 1) this.pop = Math.min(1, this.pop + dt * 6);
    const s = this.pop < 1 ? 1 + Math.sin(this.pop * Math.PI) * 0.22 - (1 - this.pop) * 0.6 : 1;
    this.mesh.scale.setScalar((this.held ? 1.08 : s) * this.r / this.r0);
  }
  place() {
    const p = this.mesh.position, h = Math.max(p.y - this.r, 0), k = 1 + h * 0.22;
    this.shadow.position.set(p.x, 0.02, p.z); this.shadow.scale.setScalar(this.r * 3 * k); this.shadow.material.opacity = 0.9 / (1 + h * 0.5);
    for (let i = 0; i < TRAIL; i++) {
      const q = this.past[i];
      if (q && i > 0) { this.tmp.position.set(...q); this.tmp.scale.setScalar((1 - i / TRAIL) * this.r / this.r0); } else this.tmp.scale.setScalar(0);
      this.tmp.updateMatrix(); this.trail.setMatrixAt(i, this.tmp.matrix);
    }
    this.trail.instanceMatrix.needsUpdate = true;
  }
}
