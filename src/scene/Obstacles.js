import * as THREE from 'three';
import { stripeTexture, chevronTexture } from './textures.js';
import { obstacleX } from '../../shared/core.js';

export class Obstacles {
  constructor(hz) {
    this.hz = hz; this.group = new THREE.Group(); this.items = [];
    this.fixed = new THREE.MeshStandardMaterial({ map: stripeTexture('#ff7a1a', '#ffffff'), roughness: 0.45 });
    this.moving = new THREE.MeshStandardMaterial({ map: stripeTexture('#7a3fd0', '#ffe04a'), roughness: 0.45 });
    this.base = new THREE.MeshStandardMaterial({ color: '#103a4a', roughness: 0.6 });
    this.board = new THREE.MeshStandardMaterial({ map: chevronTexture(), roughness: 0.4 });
    this.rail = new THREE.MeshLambertMaterial({ color: '#dfe9ec' });
  }
  load(defs) {
    this.items.forEach((i) => { i.parts.forEach((m) => { this.group.remove(m); m.traverse((c) => c.geometry?.dispose()); }); });
    this.items = defs.map((o) => {
      const root = new THREE.Group(), parts = [root], add = (geo, mat, y, shadow = true) => { const m = new THREE.Mesh(geo, mat); m.position.y = y; m.castShadow = shadow; root.add(m); return m; };
      if (o.type === 'dummy') {
        add(new THREE.CapsuleGeometry(o.radius, o.height - 2 * o.radius, 10, 24), o.move ? this.moving : this.fixed, o.height / 2);
        add(new THREE.CylinderGeometry(o.radius * 0.95, o.radius * 1.15, 0.1, 24), this.base, 0.05);
        // 顔(ボール側)
        const fy = o.height - o.radius * 0.95;
        for (const s of [-1, 1]) { const e = add(new THREE.SphereGeometry(o.radius * 0.13, 10, 8), this.base, fy, false); e.position.x = s * o.radius * 0.34; e.position.z = o.radius * 0.93; }
      } else {
        add(new THREE.BoxGeometry(o.w, o.h, o.d), this.board, o.y);
        if (o.pole) { add(new THREE.CylinderGeometry(0.06, 0.06, o.y - o.h / 2, 12), this.base, (o.y - o.h / 2) / 2); add(new THREE.CylinderGeometry(0.25, 0.3, 0.08, 20), this.base, 0.04); }
      }
      if (o.move) { const r = new THREE.Mesh(new THREE.BoxGeometry(o.move.range * 2 + o.radius * 2, 0.03, 0.14), this.rail); r.position.set(o.x, 0.015, o.z); r.receiveShadow = true; this.group.add(r); parts.push(r); }
      root.position.set(o.x, 0, o.z); this.group.add(root);
      return { o, root, parts, wob: 0 };
    });
  }
  hit(i) { this.items[i].wob = 1; }
  update(tick, dt) {
    for (const it of this.items) {
      it.root.position.x = obstacleX(it.o, tick, this.hz);
      if (it.wob > 0) { it.wob = Math.max(0, it.wob - dt * 1.8); it.root.rotation.x = Math.sin(it.wob * 22) * it.wob * 0.09; }
    }
  }
}
