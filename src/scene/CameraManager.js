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
  // area: 情報欄やメニューに隠れない縦の範囲(px)。only='goal' ならゴールだけ、なければボールまで収める
  resize(w, h, { radius = gameConfig.ball.radius, top = 0, bottom = h, only, shiftX = 0 } = {}) {
    const c = viewConfig.camera, g = gameConfig.goal, cam = this.camera;
    cam.updateMatrixWorld();
    const slope = (y, z) => { const v = new THREE.Vector3(0, y, z).applyMatrix4(cam.matrixWorldInverse); return v.y / -v.z; };
    const hi = slope(g.height + g.postRadius * 3, 0), lo = only === 'goal' ? slope(-0.1, 0) : slope(-0.05, gameConfig.ball.startZ + 0.2);
    const focal = Math.min((w / 2) * c.z / c.halfWidthAtGoal, h / 2 / Math.tan(c.minFov * Math.PI / 360), Math.max(bottom - top, 60) / (hi - lo));
    let down = Math.max(0, top - h / 2 + focal * hi);
    down = Math.min(down, bottom - h / 2 + focal * lo);
    cam.aspect = w / h;
    cam.fov = 2 * Math.atan(h / 2 / focal) * 180 / Math.PI;
    cam.setViewOffset(w, h, shiftX, -down, w, h); // updateProjectionMatrix も行われる
    const px = (x, y, z) => { const v = new THREE.Vector3(x, y, z).project(this.camera); return { x: (v.x + 1) * w / 2, y: (1 - v.y) * h / 2 }; };
    const { ball, goal } = gameConfig;
    const b = px(0, ball.radius, ball.startZ), bar = px(0, goal.height, 0), base = px(0, 0, 0), side = px(1, ball.radius, ball.startZ);
    this.view = {
      ballX: b.x, ballY: b.y, ballRadiusPx: (side.x - b.x) * radius,
      pxPerMeter: (base.y - bar.y) / goal.height, baseOffset: b.y - base.y, goalHeight: goal.height,
    };
    this.project = px;
  }
}
