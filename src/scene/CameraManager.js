import * as THREE from 'three';
import { viewConfig } from '../config/viewConfig.js';
import { gameConfig } from '../../shared/gameConfig.js';

// 正面の固定カメラ。画面の縦横比に合わせて画角だけを決め、プレイ中は動かさない。
export class CameraManager {
  constructor() {
    const c = viewConfig.camera;
    this.camera = new THREE.PerspectiveCamera(c.minFov, 1, 0.5, 120);
    this.camera.position.set(0, c.y, c.z);
    this.camera.lookAt(0, c.lookY, 0);
  }
  resize(w, h) {
    const c = viewConfig.camera;
    const need = 2 * Math.atan(c.halfWidthAtGoal / c.z / (w / h)) * 180 / Math.PI;
    this.camera.aspect = w / h;
    this.camera.fov = Math.min(Math.max(c.minFov, need), 75);
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld();
    const px = (x, y, z) => { const v = new THREE.Vector3(x, y, z).project(this.camera); return { x: (v.x + 1) * w / 2, y: (1 - v.y) * h / 2 }; };
    const { ball, goal } = gameConfig;
    const b = px(0, ball.radius, ball.startZ), top = px(0, goal.height, 0), base = px(0, 0, 0), side = px(1, ball.radius, ball.startZ);
    this.view = {
      ballX: b.x, ballY: b.y, ballRadiusPx: (side.x - b.x) * ball.radius,
      pxPerMeter: (base.y - top.y) / goal.height, baseOffset: b.y - base.y, goalHeight: goal.height,
    };
    this.project = px;
  }
}
