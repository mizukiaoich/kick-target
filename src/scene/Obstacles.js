import * as THREE from 'three';
import { stripeTexture, chevronTexture } from './textures.js';
import { obstacleX, obstacleY, spinnerTurn } from '../../shared/core.js';

const alongY = (o) => o.move?.axis === 'y';
export class Obstacles {
  constructor(hz) {
    this.hz = hz; this.group = new THREE.Group(); this.items = [];
    this.fixed = new THREE.MeshStandardMaterial({ map: stripeTexture('#ff7a1a', '#ffffff'), roughness: 0.45 });
    this.moving = new THREE.MeshStandardMaterial({ map: stripeTexture('#7a3fd0', '#ffe04a'), roughness: 0.45 });
    this.base = new THREE.MeshStandardMaterial({ color: '#103a4a', roughness: 0.6 });
    this.board = new THREE.MeshStandardMaterial({ map: chevronTexture(), roughness: 0.4 });
    this.glass = new THREE.MeshStandardMaterial({ color: '#8fe3ff', transparent: true, opacity: 0.34, roughness: 0.1, depthWrite: false, side: THREE.DoubleSide });
    this.edge = new THREE.LineBasicMaterial({ color: '#ffffff' });
    this.bouncy = new THREE.MeshStandardMaterial({ color: '#17c3a2', roughness: 0.25, transparent: true, opacity: 0.8 });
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
      } else if (o.type === 'spinner') {
        const bar = add(new THREE.CapsuleGeometry(o.radius, o.length, 8, 16), this.fixed, o.y); bar.userData.spin = true;
        add(new THREE.SphereGeometry(o.radius * 1.9, 18, 12), this.base, o.y); add(new THREE.CylinderGeometry(0.05, 0.05, o.y, 10), this.base, o.y / 2).position.z = -0.2;
      } else if (o.type === 'plate') {
        const geo = new THREE.BoxGeometry(o.w, o.h, o.d), m = add(geo, this.bouncy, o.y); m.rotation.y = Math.atan2(o.nx, o.nz); m.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo), this.edge));
      } else if (o.type === 'warp') {
        const mat = new THREE.MeshBasicMaterial({ color: o.color }), disc = new THREE.MeshBasicMaterial({ color: o.color, transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false });
        const ring = (x, y, z, op) => { const g = new THREE.Group(); g.add(new THREE.Mesh(new THREE.TorusGeometry(o.radius + 0.05, 0.07, 12, 40), mat), new THREE.Mesh(new THREE.CircleGeometry(o.radius, 36), op ? disc : disc.clone())); if (!op) g.children[1].material.opacity = 0.12; g.position.set(x, y, z); root.add(g); };
        ring(0, o.y, 0, true); ring(o.to.x - o.x, o.to.y, o.to.z - o.z, false);
      } else {
        const geo = new THREE.BoxGeometry(o.w, o.h, o.d), m = add(geo, o.glass ? this.glass : this.board, alongY(o) ? 0 : o.y, !o.glass);
        if (o.glass) m.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo), this.edge));
        if (o.pole) { add(new THREE.CylinderGeometry(0.06, 0.06, o.y - o.h / 2, 12), this.base, (o.y - o.h / 2) / 2); add(new THREE.CylinderGeometry(0.25, 0.3, 0.08, 20), this.base, 0.04); }
      }
      if (alongY(o)) { const len = o.y + o.move.range + o.h / 2; for (const s of [-1, 1]) { const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, len, 8), this.rail); pole.position.set(o.x + s * (o.w / 2 + 0.06), len / 2, o.z); this.group.add(pole); parts.push(pole); } }
      else if (o.move && !o.glass) { const r = new THREE.Mesh(new THREE.BoxGeometry(o.move.range * 2 + (o.radius ? o.radius * 2 : o.w), 0.03, 0.14), this.rail); r.position.set(o.x, 0.015, o.z); r.receiveShadow = true; this.group.add(r); parts.push(r); }
      root.position.set(o.x, 0, o.z); this.group.add(root);
      return { o, root, parts, wob: 0 };
    });
  }
  hit(i) { this.items[i].wob = 1; }
  update(tick, dt) {
    for (const it of this.items) {
      it.root.position.x = obstacleX(it.o, tick, this.hz);
      if (alongY(it.o)) it.root.position.y = obstacleY(it.o, tick, this.hz);
      if (it.o.type === 'spinner') it.root.children[0].rotation.z = spinnerTurn(it.o, tick, this.hz) * Math.PI * 2 - Math.PI / 2;
      if (it.wob > 0 && it.o.type === 'dummy') { it.wob = Math.max(0, it.wob - dt * 1.8); it.root.rotation.x = Math.sin(it.wob * 22) * it.wob * 0.09; }
    }
  }
}
