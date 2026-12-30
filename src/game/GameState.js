// 進行状態と、そこから移れる先。想定外の遷移はすぐ分かるように例外にする。
export const State = Object.freeze({ TITLE: 'TITLE', STAGE_START: 'STAGE_START', READY: 'READY', SHOOTING: 'SHOOTING', SHOT_RESULT: 'SHOT_RESULT', STAGE_CLEAR: 'STAGE_CLEAR', NEXT_STAGE: 'NEXT_STAGE', GAME_CLEAR: 'GAME_CLEAR', GAME_OVER: 'GAME_OVER', RESULT: 'RESULT' });
const next = {
  TITLE: ['STAGE_START'], STAGE_START: ['READY'], READY: ['SHOOTING'], SHOOTING: ['SHOT_RESULT'],
  SHOT_RESULT: ['READY', 'STAGE_CLEAR', 'GAME_CLEAR', 'GAME_OVER'], STAGE_CLEAR: ['NEXT_STAGE'], NEXT_STAGE: ['STAGE_START'],
  GAME_CLEAR: ['RESULT'], GAME_OVER: ['RESULT'], RESULT: ['STAGE_START'],
};
export class GameState {
  constructor() { this.value = State.TITLE; this.paused = false; }
  is(...s) { return s.includes(this.value); }
  to(s) { if (s !== State.TITLE && !next[this.value].includes(s)) throw new Error(`状態遷移が不正: ${this.value} -> ${s}`); this.value = s; }
  get playing() { return !this.is(State.TITLE, State.RESULT); }
}
