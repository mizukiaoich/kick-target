import { GameCore, quantizeInput } from '../../shared/core.js';
import { State, GameState } from './GameState.js';
import { viewConfig } from '../config/viewConfig.js';

const T = viewConfig.timing;
// 時間を進め、ルール(core)の出来事を 描画・音・画面 へ振り分ける
export class GameManager {
  constructor({ cfg, stages, scene, screen, audio, vibrate, onResult, onPause }) {
    Object.assign(this, { cfg, stages, scene, screen, audio, vibrate, onResult, onPause });
    this.state = new GameState(); this.core = new GameCore(cfg, stages); this.acc = 0; this.timers = []; this.idle = 0; this.shotsSeen = 0;
    scene.loadStage(this.core); scene.panels.show(this.core.panels, true);
  }
  after(sec, fn) { this.timers.push({ sec, fn }); }
  // practice: { course, from } を渡すと練習(ランキングに関係しない)
  start(practice = null) {
    this.practice = practice; const list = practice ? practice.course.stages : this.stages; this.list = list;
    this.timers = []; this.acc = 0; this.state.paused = false; if (!this.state.is(State.RESULT)) this.state.to(State.TITLE);
    this.core = new GameCore(this.cfg, list, practice ? practice.from : 0); this.endTick = 0; this.shotsSeen = 0; this.scene.fx.clear(); this.audio.music('game'); this.beginStage();
  }
  beginStage() {
    this.state.to(State.STAGE_START); const st = this.core.stage;
    this.scene.loadStage(this.core); this.onStage?.(st); this.scene.panels.show(this.core.panels, true); this.scene.ball.reset(); this.screen.update(this.core); this.screen.clearLabel(); this.screen.setGuide('');
    this.screen.showBanner('start', st.name, [this.practice ? `${this.practice.course.name}　${st.note}` : st.note, `ボール ${this.core.balls}球`]); this.audio.play('stage');
    this.after(T.stageIntro, () => { this.screen.hideBanner(); this.ready(); });
  }
  ready() { this.state.to(State.READY); this.scene.veilOn = true; this.readyTick = this.core.tick; this.idle = 0; this.scene.ball.reset(); this.guide(); }
  guide() {
    const st = this.core.stage;
    if (st.flip) { this.screen.setGuide(this.shotsSeen < 3 ? 'ボールから下へフリック' : ''); return; }
    this.screen.setGuide(this.shotsSeen < 2 ? 'ボールから上へフリック' : this.shotsSeen < 4 ? '弧を描いてフリックするとカーブ' : ''); }
  get canShoot() { return !this.state.paused && this.state.is(State.READY) && this.core.status === 'ready' && (!this.endTick || this.core.tick >= this.endTick + this.cfg.validation.minTicksBetweenShots); }
  flick(raw) {
    if (!this.canShoot) return;
    if (this.core.stage.mirror) raw = { ...raw, x: -raw.x, c: -raw.c }; // 左右逆転は入力を裏返すだけ。以後の計算は同じ
    if (!this.core.shoot(quantizeInput(raw, this.cfg))) return;
    this.state.to(State.SHOOTING); this.shotsSeen++; this.endTick = 0; this.screen.setGuide(''); this.screen.clearLabel(); this.screen.update(this.core); this.audio.play('shoot'); this.vibrate('shoot');
  }
  handle(e) {
    const { scene: s, audio: a } = this;
    switch (e.type) {
      case 'panels': {
        s.panels.smash(e); for (const i of e.indices) s.fx.ring(this.core.panelX(i), this.core.rects[i].y, 0.25, 1.5, '#fff6c2');
        a.play('hit'); a.play('break', this.core.ball?.hits ?? e.indices.length); this.vibrate('panel'); this.screen.update(this.core); this.screen.breakLabel(this.core.ball?.hits ?? e.indices.length); this.labelLeft = T.breakLabel; break;
      }
      case 'obstacle': a.play('obstacle'); this.vibrate('obstacle'); s.obstacles.hit(e.index); s.fx.ring(e.x, e.y, e.z + 0.3, 0.7, '#ffd02e'); break;
      case 'warp': a.play('warp'); s.fx.ring(e.x, e.y, e.z, 0.9, '#fff'); s.fx.ring(e.x2, e.y2, e.z2, 0.9, '#fff'); s.ball.past = []; break;
      case 'post': a.play('post'); break;
      case 'net': a.play('net'); s.goal.hit(e.x, e.y, e.speed); break;
      case 'ground': if (e.speed > 2) a.play('net'); break;
      case 'shotEnd': this.shotEnd(e); break;
    }
  }
  shotEnd(e) {
    this.state.to(State.SHOT_RESULT); this.endTick = this.core.tick; this.scene.ball.hide(); this.screen.update(this.core); const c = this.core;
    if (e.status === 'ready') { this.after(T.nextBall, () => this.ready()); return; }
    this.after(0.35, () => {
      if (e.status === 'stageClear') {
        this.state.to(State.STAGE_CLEAR); this.endTick = 0; this.screen.clearLabel(); this.screen.showBanner('clear', 'STAGE CLEAR', [`9枚破壊　累計${c.total}枚`, `残り${c.balls - this.cfg.balls.refillPerClear}球 ＋ ${this.cfg.balls.refillPerClear}球補充`]);
        this.audio.play('stageClear'); this.vibrate('stageClear'); this.scene.fx.celebrate(0.7);
        this.after(T.stageClear, () => { this.state.to(State.NEXT_STAGE); c.nextStage(); this.beginStage(); });
      } else if (e.status === 'gameClear') {
        this.state.to(State.GAME_CLEAR); this.endTick = 0; this.screen.clearLabel(); this.screen.showBanner('gameclear', 'GAME CLEAR', [`累計${c.total}枚　全パネル破壊！`]); this.audio.music(null); this.audio.play('gameClear'); this.vibrate('gameClear'); this.scene.fx.celebrate(6); this.after(T.gameClear, () => this.result());
      } else {
        this.state.to(State.GAME_OVER); this.endTick = 0; this.screen.clearLabel(); this.screen.showBanner('over', 'GAME OVER', [`残りパネル ${c.remaining}枚`, `累計${c.total}枚`]); this.audio.music(null); this.audio.play('gameOver'); this.after(T.gameOver, () => this.result());
      }
    });
  }
  result() { this.state.to(State.RESULT); this.scene.veilOn = false; this.screen.hideBanner(); this.audio.music('result'); this.onResult(this.core); }
  toTitle() { this.state.to(State.TITLE); this.state.paused = false; this.timers = []; this.practice = null; this.core = new GameCore(this.cfg, this.stages); this.endTick = 0; this.scene.fx.clear(); this.scene.loadStage(this.core); this.onStage?.(this.core.stage); this.scene.panels.show(this.core.panels, true); this.scene.ball.reset(); this.audio.music('title'); }
  pause() { if (this.state.paused || !this.state.playing) return; this.state.paused = true; this.audio.music(null); this.onPause(); }
  resume() { this.state.paused = false; this.acc = 0; this.audio.music(this.state.is(State.GAME_CLEAR, State.GAME_OVER) ? null : 'game'); }

  frame(dt) {
    if (this.state.paused) return;
    for (const t of [...this.timers]) { t.sec -= dt; if (t.sec <= 0) { this.timers.splice(this.timers.indexOf(t), 1); t.fn(); } }
    if (this.labelLeft > 0 && (this.labelLeft -= dt) <= 0) this.screen.clearLabel();
    if (this.state.is(State.STAGE_START, State.READY, State.SHOOTING, State.SHOT_RESULT)) {
      const step = 1 / this.cfg.physics.hz; this.acc = Math.min(this.acc + dt, 0.1);
      while (this.acc >= step) {
        this.acc -= step; const flying = this.core.status === 'flying';
        for (const e of this.core.step()) this.handle(e);
        if (flying && this.core.ball) this.scene.ball.follow(this.core.ball, step);
      }
    }
    if (this.state.is(State.READY) && !this.core.stage.flip && this.shotsSeen >= 4 && (this.idle += dt) > 9) { this.idle = -1e9; this.screen.setGuide('ボールから上へフリック'); }
    this.scene.update(dt, this.core.tick);
  }
}
