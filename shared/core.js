// ゲームのルールと物理。描画・入力・通信には一切依存しない。
// 端末とサーバーで同じ結果になる必要があるため、使う演算は + - * / と Math.sqrt に限る。
// (Math.sin や Math.pow はブラウザごとに最後の桁が違うことがある)

const sqrt = Math.sqrt;
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

export function panelRects(cfg) {
  const { cols, rows, width, height, gap, bottom } = cfg.panel;
  const out = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      out.push({
        index: r * cols + c, // 左上が0、右下が8
        x: (c - (cols - 1) / 2) * (width + gap),
        y: bottom + height / 2 + (rows - 1 - r) * (height + gap),
      });
    }
  }
  return out;
}

// 回転用の三角関数。t は1周を1とする角度。組み込みの Math.sin は環境差があるので使わない
export function sinTurn(t) {
  let u = t - Math.floor(t), s = 1;
  if (u >= 0.5) { u -= 0.5; s = -1; }
  if (u > 0.25) u = 0.5 - u;
  const x = u * 6.283185307179586, q = x * x;
  return s * x * (1 - q / 6 * (1 - q / 20 * (1 - q / 42 * (1 - q / 72 * (1 - q / 110)))));
}
export const cosTurn = (t) => sinTurn(t + 0.25);

// 一定速度で往復し、端で反転する動き
function swing(m, tick, hz) {
  const { range, speed, phase = 0 } = m;
  const cycle = 4 * range;
  let d = (tick / hz) * speed + phase * cycle;
  d -= Math.floor(d / cycle) * cycle;
  const off = d < range ? d : d < 3 * range ? 2 * range - d : d - 4 * range;
  return off;
}
const alongY = (o) => !!o.move && o.move.axis === 'y';
// 障害物の現在位置
export function obstacleX(o, tick, hz) { return o.move && !alongY(o) ? o.x + swing(o.move, tick, hz) : o.x; }
export function obstacleY(o, tick, hz) { return alongY(o) ? o.y + swing(o.move, tick, hz) : o.y; }
export const spinnerTurn = (o, tick, hz) => (tick / hz) * o.spin + (o.phase || 0);
// パネルの段ごとの左右のずれ
export function panelShift(stage, row, tick, hz) {
  const m = stage.panelMove; if (!m) return 0;
  return swing({ range: m.range, speed: m.speed, phase: m.rows ? m.rows[row] : 0 }, tick, hz);
}

function obstacleVx(o, tick, hz) {
  if (!o.move || alongY(o)) return 0;
  return (obstacleX(o, tick + 1, hz) - obstacleX(o, tick, hz)) * hz;
}

// 入力を整数に丸める。端末もこの丸めた値で飛ばすので、サーバーの再計算と一致する。
// x,y: 狙い(mm) / c: 曲がり(1/1000) / l: 長さ(1/1000) / q: 速さ(1/1000) / d: 所要ミリ秒
export function quantizeInput(i, cfg) {
  const s = cfg.shot;
  const int = (v) => Math.round(v) || 0;
  return {
    x: int(clamp(i.x, -s.maxAimX, s.maxAimX) * 1000),
    y: int(clamp(i.y, -s.maxAimY, s.maxAimY) * 1000),
    c: int(clamp(i.c, -1, 1) * 1000),
    l: int(clamp(i.l, 0, 1) * 1000),
    q: int(clamp(i.q, 0, 1) * 1000),
    d: int(clamp(i.d, cfg.validation.minFlickMs, cfg.validation.maxFlickMs)),
  };
}

export function isValidInput(i, cfg) {
  const s = cfg.shot, v = cfg.validation;
  const ok = (n, lo, hi) => Number.isInteger(n) && n >= lo && n <= hi;
  return !!i && ok(i.x, -s.maxAimX * 1000, s.maxAimX * 1000) && ok(i.y, -s.maxAimY * 1000, s.maxAimY * 1000)
    && ok(i.c, -1000, 1000) && ok(i.l, 0, 1000) && ok(i.q, 0, 1000) && ok(i.d, v.minFlickMs, v.maxFlickMs);
}

// 狙った点へ、重力・空気抵抗・カーブを織り込んで届く初速を求める。
// stage に仕掛けがあれば、ボールの大きさ・重力の見積もり・速さが変わる。
export function launch(i, cfg, stage = {}) {
  const { shot: s, physics: p, ball } = cfg;
  const dt = 1 / p.hz, D = ball.startZ, r = stage.ballRadius ?? ball.radius, g = stage.aimGravity ?? stage.gravity ?? p.gravity;
  const speed = clamp(s.minSpeed + s.speedFromLength * i.l / 1000 + s.speedFromQuickness * i.q / 1000, s.minSpeed, s.maxSpeed) * (stage.speedScale ?? 1);
  const aimX = i.x / 1000, aimY = i.y / 1000 < r ? r : i.y / 1000;
  const bulge = clamp((i.c / 1000) * s.curveBulge, -s.maxBulge, s.maxBulge);
  const spin = (-8 * speed * bulge) / (D * D);

  // 初速1あたりの到達距離 A、重力による落下 G、カーブによる横ずれ C を積算する
  let decay = 1, A = 0, gv = 0, G = 0, cv = 0, C = 0, sp = spin;
  for (let n = 0; n < 600 && A * speed < D; n++) {
    decay -= decay * p.airDrag * dt;
    gv += (g - gv * p.airDrag) * dt;
    cv += (sp * speed * decay - cv * p.airDrag) * dt;
    sp -= sp * p.spinDecay * dt;
    A += decay * dt; G += gv * dt; C += cv * dt;
  }
  return {
    vx: (aimX - s.curveCompensation * C) / A,
    vy: (aimY - r + G) / A,
    vz: -speed,
    spin,
  };
}

export class GameCore {
  constructor(cfg, stages, firstStage = 0) {
    this.cfg = cfg;
    this.stages = stages;
    this.rects = panelRects(cfg);
    this.stageIndex = firstStage;
    this.balls = cfg.balls.initial;
    this.total = 0;
    this.stageResults = [];
    this.shots = [];
    this.loadStage();
  }

  loadStage() {
    this.panels = this.rects.map(() => true);
    this.tick = 0;
    this.status = 'ready'; // ready | flying | stageClear | gameClear | gameOver
    this.ball = null;
    const st = this.stage = this.stages[this.stageIndex];
    this.obstacles = st.obstacles;
    this.radius = st.ballRadius ?? this.cfg.ball.radius;
    this.gravity = st.gravity ?? this.cfg.physics.gravity;
    this.panelW = this.cfg.panel.width * (st.panelScaleX ?? 1);
  }

  // 今のパネルの中心の左右位置
  panelX(i) { const st = this.stage; return this.rects[i].x * (st.panelScaleX ?? 1) + panelShift(st, Math.floor(i / this.cfg.panel.cols), this.tick, this.cfg.physics.hz); }

  get remaining() { return this.panels.reduce((n, a) => n + (a ? 1 : 0), 0); }
  get finished() { return this.status === 'gameClear' || this.status === 'gameOver'; }

  shoot(input) {
    if (this.status !== 'ready' || this.balls <= 0) return false;
    this.balls--;
    this.shots.push({ s: this.stageIndex, t: this.tick, ...input });
    const v = launch(input, this.cfg, this.stage);
    this.ball = {
      x: 0, y: this.radius, z: this.cfg.ball.startZ,
      vx: v.vx, vy: v.vy, vz: v.vz, spin: v.spin,
      age: 0, netAge: -1, hits: 0,
    };
    this.status = 'flying';
    return true;
  }

  nextStage() {
    if (this.status !== 'stageClear') return false;
    this.stageIndex++;
    this.loadStage();
    return true;
  }

  // 1/hz 秒進める。起きた出来事を配列で返す。
  step() {
    const ev = [];
    this.tick++;
    if (this.status === 'flying') this.stepBall(ev);
    return ev;
  }

  stepBall(ev) {
    const b = this.ball, { physics: p, goal: g, shotEnd: e } = this.cfg;
    const r = this.radius, dt = 1 / p.hz;
    b.age++;
    const px = b.x, py = b.y, pz = b.z;

    b.vx += (-b.spin * b.vz - b.vx * p.airDrag) * dt;
    b.vy += (-this.gravity - b.vy * p.airDrag) * dt;
    b.vz += -b.vz * p.airDrag * dt;
    b.spin -= b.spin * p.spinDecay * dt;
    if (this.stage.wind) b.vx += this.stage.wind * dt;
    b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;

    if (b.y < r) {
      b.y = r;
      if (b.vy < -p.groundMinBounce) { ev.push({ type: 'ground', speed: -b.vy }); b.vy = -b.vy * p.groundBounce; }
      else if (b.vy < 0) b.vy = 0;
      const h = sqrt(b.vx * b.vx + b.vz * b.vz);
      const k = h > p.groundFriction * dt ? 1 - (p.groundFriction * dt) / h : 0;
      b.vx *= k; b.vz *= k;
    }

    if (b.netAge < 0) { // ネットに入った後は結果が確定しているので、当たり判定をしない
      for (let i = 0; i < this.obstacles.length; i++) this.hitObstacle(this.obstacles[i], i, ev, pz);
      if (b.z < 1 && b.z > -1) { this.hitPanels(ev); this.hitFrame(ev); }
    }
    if (b.z < 0.2) this.hitNet(px, py, pz, ev);

    if (b.netAge >= 0) { if (++b.netAge > e.afterNetSec * p.hz) this.endShot(ev); return; }
    const sp = sqrt(b.vx * b.vx + b.vy * b.vy + b.vz * b.vz);
    const o = e.bounds;
    const out = b.x > o.x || b.x < -o.x || b.y > o.yMax || b.y < o.yMin || b.z < o.zMin || b.z > o.zMax;
    if (out || (sp < e.stopSpeed && b.y <= r + 0.01) || b.age > e.maxSec * p.hz) this.endShot(ev);
  }

  hitPanels(ev) {
    const b = this.ball, { panel: q, physics: p } = this.cfg, r = this.radius;
    const cz = clamp(b.z, -q.thickness / 2, q.thickness / 2);
    const broken = [];
    let nx = 0, ny = 0, nz = 0;
    for (const R of this.rects) {
      if (!this.panels[R.index]) continue;
      const X = this.stage.panelMove || this.stage.panelScaleX ? this.panelX(R.index) : R.x;
      const dx = b.x - clamp(b.x, X - this.panelW / 2, X + this.panelW / 2);
      const dy = b.y - clamp(b.y, R.y - q.height / 2, R.y + q.height / 2);
      const dz = b.z - cz;
      if (dx * dx + dy * dy + dz * dz > r * r) continue;
      this.panels[R.index] = false;
      this.total++; b.hits++;
      broken.push(R.index);
      nx += dx; ny += dy; nz += dz;
    }
    if (!broken.length) return;
    ev.push({ type: 'panels', indices: broken, x: b.x, y: b.y, vx: b.vx, vy: b.vy, vz: b.vz });
    const n = sqrt(nx * nx + ny * ny + nz * nz);
    if (n > 0) {
      const vn = (b.vx * nx + b.vy * ny + b.vz * nz) / n;
      if (vn < 0) { const k = (-vn * p.panelDeflect) / n; b.vx += nx * k; b.vy += ny * k; b.vz += nz * k; }
    }
    for (let i = 0; i < broken.length; i++) { b.vx *= p.panelSpeedKeep; b.vy *= p.panelSpeedKeep; b.vz *= p.panelSpeedKeep; }
  }

  // 球面が (cx,cy,cz) に最も近い点で触れていたら押し戻して反射させる
  bounce(cx, cy, cz, reach, restitution, surfaceVx, surfaceVy = 0) {
    const b = this.ball;
    const dx = b.x - cx, dy = b.y - cy, dz = b.z - cz;
    const d2 = dx * dx + dy * dy + dz * dz;
    if (d2 >= reach * reach || d2 === 0) return 0;
    const d = sqrt(d2), nx = dx / d, ny = dy / d, nz = dz / d;
    b.x = cx + nx * reach; b.y = cy + ny * reach; b.z = cz + nz * reach;
    const vn = (b.vx - surfaceVx) * nx + (b.vy - surfaceVy) * ny + b.vz * nz;
    if (vn >= 0) return 0;
    const j = -(1 + restitution) * vn;
    b.vx += nx * j; b.vy += ny * j; b.vz += nz * j;
    b.spin *= this.cfg.physics.spinAfterHit;
    return -vn;
  }

  hitFrame(ev) {
    const b = this.ball, g = this.cfg.goal, p = this.cfg.physics;
    const reach = this.radius + g.postRadius;
    const w = g.halfWidth + g.postRadius, h = g.height + g.postRadius;
    const y = clamp(b.y, 0, h);
    const s = this.bounce(-w, y, 0, reach, p.postBounce, 0) || this.bounce(w, y, 0, reach, p.postBounce, 0)
      || this.bounce(clamp(b.x, -w, w), h, 0, reach, p.postBounce, 0);
    if (s > 0.3) ev.push({ type: 'post', speed: s });
  }

  hitObstacle(o, index, ev, pz) {
    const b = this.ball, p = this.cfg.physics, r = this.radius;
    if (o.type === 'plate') return this.hitPlate(o, index, ev);
    if (o.type === 'warp') { // 輪の面を奥へ通り抜けたら、対の輪から同じ向きで出る
      const dx = b.x - o.x, dy = b.y - o.y;
      if (pz > o.z && b.z <= o.z && dx * dx + dy * dy < o.radius * o.radius) {
        ev.push({ type: 'warp', index, x: o.x, y: o.y, z: o.z, x2: o.to.x, y2: o.to.y, z2: o.to.z });
        b.x += o.to.x - o.x; b.y += o.to.y - o.y; b.z += o.to.z - o.z;
        if (o.to.turn) { b.vx = -b.vx; b.spin = -b.spin; }
      }
      return;
    }
    const dz = b.z - o.z;
    if (dz > 1.2 || dz < -1.2) return;
    const ox = obstacleX(o, this.tick, p.hz), vx = obstacleVx(o, this.tick, p.hz);
    let s = 0;
    if (o.type === 'spinner') { // 正面を向いて回る棒
      const t = spinnerTurn(o, this.tick, p.hz), c = cosTurn(t), n = sinTurn(t), w = o.spin * 6.283185307179586;
      const k = clamp((b.x - o.x) * c + (b.y - o.y) * n, -o.length / 2, o.length / 2);
      s = this.bounce(o.x + k * c, o.y + k * n, o.z, r + o.radius, p.obstacleBounce, -w * k * n, w * k * c);
    } else if (o.type === 'dummy') {
      s = this.bounce(ox, clamp(b.y, o.radius, o.height - o.radius), o.z, r + o.radius, p.obstacleBounce, vx);
    } else {
      const oy = obstacleY(o, this.tick, p.hz), vy = alongY(o) ? (obstacleY(o, this.tick + 1, p.hz) - oy) * p.hz : 0;
      s = this.bounce(clamp(b.x, ox - o.w / 2, ox + o.w / 2), clamp(b.y, oy - o.h / 2, oy + o.h / 2),
        clamp(b.z, o.z - o.d / 2, o.z + o.d / 2), r, p.obstacleBounce, vx, vy);
      if (!s && o.pole) s = this.bounce(ox, clamp(b.y, 0, oy - o.h / 2), o.z, r + 0.06, p.obstacleBounce, vx);
    }
    if (s > 0.2) ev.push({ type: 'obstacle', index, speed: s, x: b.x, y: b.y, z: b.z });
  }

  // 斜めに立つはね返り板。(nx,nz) は板の表の向き。よく弾む
  hitPlate(o, index, ev) {
    const b = this.ball, len = sqrt(o.nx * o.nx + o.nz * o.nz), nx = o.nx / len, nz = o.nz / len;
    const dx = b.x - o.x, dz = b.z - o.z;
    const a = clamp(dx * nz - dz * nx, -o.w / 2, o.w / 2), d = clamp(dx * nx + dz * nz, -o.d / 2, o.d / 2);
    const s = this.bounce(o.x + a * nz + d * nx, clamp(b.y, o.y - o.h / 2, o.y + o.h / 2), o.z - a * nx + d * nz, this.radius, 0.92, 0);
    if (s > 0.2) ev.push({ type: 'obstacle', index, speed: s, x: b.x, y: b.y, z: b.z });
  }

  hitNet(px, py, pz, ev) {
    const b = this.ball, g = this.cfg.goal, keep = this.cfg.physics.netKeep, pad = 0.12;
    const zin = b.z < -pad && b.z > -g.depth - 0.4;
    if (!zin) return;
    let hit = 0;
    const inX = (x) => x > -g.halfWidth && x < g.halfWidth;
    // 奥・左右・上の網。どちら側から来ても、元いた側へ押し戻す
    if (inX(px) && py < g.height && pz > -g.depth && b.z < -g.depth + pad) { hit = -b.vz; b.z = -g.depth + pad; b.vz *= -keep; }
    for (const side of [-1, 1]) {
      const w = side * g.halfWidth;
      if (b.y < g.height && b.z > -g.depth && (px - w) * (b.x - w) < 0) { b.x = w + (px < w ? -pad : pad); const v = b.vx < 0 ? -b.vx : b.vx; b.vx *= -keep; if (v > hit) hit = v; }
    }
    if (inX(b.x) && b.z > -g.depth && (py - g.height) * (b.y - g.height) < 0) { b.y = g.height + (py < g.height ? -pad : pad); b.vy *= -keep; if (hit < 1) hit = 1; }
    if (hit > 0.5) {
      b.vx *= 0.35; b.vz *= 0.8; b.spin = 0;
      if (b.netAge < 0) { b.netAge = 0; ev.push({ type: 'net', speed: hit, x: b.x, y: b.y, z: b.z }); }
    }
  }

  // 描画のいらない再計算用。ネットに入った後の待ち時間を飛ばす(結果と経過時間は step と同じ)
  runShot() {
    while (this.status === 'flying') {
      this.step();
      if (this.ball && this.ball.netAge >= 0) {
        const left = Math.floor(this.cfg.shotEnd.afterNetSec * this.cfg.physics.hz) - this.ball.netAge;
        if (left > 0) { this.ball.netAge += left; this.tick += left; }
      }
    }
  }

  endShot(ev) {
    const hits = this.ball.hits;
    this.ball = null;
    if (this.remaining === 0) {
      this.recordStage(true);
      if (this.stageIndex === this.stages.length - 1) this.status = 'gameClear';
      else { this.status = 'stageClear'; this.balls += this.cfg.balls.refillPerClear; }
    } else if (this.balls === 0) {
      this.recordStage(false);
      this.status = 'gameOver';
    } else this.status = 'ready';
    ev.push({ type: 'shotEnd', hits, status: this.status });
  }

  recordStage(cleared) {
    this.stageResults.push({ stage: this.stageIndex + 1, destroyed: this.rects.length - this.remaining, cleared, balls: this.balls });
  }

  summary() {
    return { clearedAll: this.status === 'gameClear', destroyed: this.total, stageResults: this.stageResults, ballsLeft: this.balls };
  }
}

// シュート入力の記録だけを頼りに、最初から最後まで遊び直して結果を求める。
export function replay(shots, cfg, stages) {
  const fail = (reason) => ({ ok: false, reason });
  const maxShots = cfg.balls.initial + cfg.balls.refillPerClear * (stages.length - 1);
  if (!Array.isArray(shots) || !shots.length || shots.length > maxShots) return fail('shot_count');
  const core = new GameCore(cfg, stages);
  const v = cfg.validation;
  let earliest = 0;
  for (const s of shots) {
    if (!isValidInput(s, cfg)) return fail('bad_input');
    if (core.status === 'stageClear') { core.nextStage(); earliest = 0; }
    if (core.status !== 'ready') return fail('after_finish');
    if (s.s !== core.stageIndex) return fail('stage_order');
    if (!Number.isInteger(s.t) || s.t < earliest || s.t > v.maxTick) return fail('timing');
    core.tick = s.t;
    core.shoot({ x: s.x, y: s.y, c: s.c, l: s.l, q: s.q, d: s.d });
    core.runShot();
    earliest = core.tick + v.minTicksBetweenShots;
  }
  if (!core.finished) return fail('unfinished');
  return { ok: true, ...core.summary() };
}
