import * as THREE from 'three';
import { CameraManager } from './CameraManager.js';
import { createStadium } from './Stadium.js';
import { Goal } from './Goal.js';
import { Ball } from './Ball.js';
import { Panels } from './Panel.js';
import { Obstacles } from './Obstacles.js';
import { Effects } from './Effects.js';
import { Veil } from './Veil.js';

export class SceneManager {
  constructor(canvas, cfg) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.maxRatio = Math.min(window.devicePixelRatio || 1, 2); this.ratio = this.maxRatio;
    this.scene = new THREE.Scene(); this.scene.background = new THREE.Color('#7dcff5');
    this.scene.add(new THREE.HemisphereLight('#eaf8ff', '#5d9a55', 1.9));
    const sun = new THREE.DirectionalLight('#fff3d6', 2.5); sun.position.set(-5, 12, 14); sun.target.position.set(0, 0, 3);
    sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.radius = 3; sun.shadow.bias = -0.0015;
    Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 9, bottom: -9, near: 1, far: 34 });
    this.scene.add(sun, sun.target);
    this.cam = new CameraManager();
    this.goal = new Goal(cfg); this.ball = new Ball(cfg); this.panels = new Panels(cfg); this.obstacles = new Obstacles(cfg.physics.hz); this.fx = new Effects(); this.veil = new Veil(); this.stadium = createStadium(); this.baseRadius = cfg.ball.radius; this.hz = cfg.physics.hz;
    this.scene.add(this.stadium, this.veil.mesh, this.goal.group, this.panels.group, this.obstacles.group, this.ball.group, this.fx.group);
    this.slow = 0; this.frames = 0;
    this.resize();
    new ResizeObserver(() => this.resize()).observe(canvas.parentElement);
  }
  resize() {
    const w = this.canvas.parentElement.clientWidth || innerWidth, h = this.canvas.parentElement.clientHeight || innerHeight;
    this.renderer.setPixelRatio(this.ratio); this.renderer.setSize(w, h, false);
    this.cam.resize(w, h, this.getArea?.(w, h));
  }
  // 重い端末では解像度、次に影の順で負荷を下げる
  watchSpeed(dt) {
    if (dt > 0.2) return;
    this.frames++; if (dt > 1 / 42) this.slow++;
    if (this.frames < 90) return;
    if (this.slow > 45) {
      if (this.ratio > 1) { this.ratio = Math.max(1, this.ratio - 0.5); this.resize(); }
      else if (this.renderer.shadowMap.enabled) { this.renderer.shadowMap.enabled = false; this.scene.traverse((o) => { if (o.material) o.material.needsUpdate = true; }); }
      else if (this.ratio > 0.7) { this.ratio = 0.7; this.resize(); }
    }
    this.frames = this.slow = 0;
  }
  // ステージの仕掛けに合わせて景色を整える
  loadStage(core) {
    const s = core.stage; this.core = core;
    this.obstacles.load(s.obstacles); this.ball.setRadius(s.ballRadius ?? this.baseRadius); this.fx.setWind(s.wind); this.veil.set(s);
    if (!!s.moon !== !!this.moon) { this.moon = !!s.moon; this.stadium.userData.setMoon(this.moon); this.scene.background.set(this.moon ? '#0b1030' : '#7dcff5'); }
    this.canvas.classList.toggle('flipped', !!s.flip); this.veilOn = false;
  }
  update(dt, tick) {
    this.veil.update(tick / this.hz, this.cam, this.ball.mesh.position, { h: this.canvas.clientHeight }, this.ratio, this.veilOn);
    this.goal.update(dt); this.ball.update(dt); this.panels.update(dt); if (this.core) this.panels.setShift((i) => this.core.panelX(i), this.core.stage.panelScaleX ?? 1); this.obstacles.update(tick, dt); this.fx.update(dt); }
  render() { this.renderer.render(this.scene, this.cam.camera); }
}
