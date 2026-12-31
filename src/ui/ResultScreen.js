import { h, button, grid } from './dom.js';
export class ResultScreen {
  constructor({ ui, retry, quit, choose }) {
    this.floating = true;
    this.box = h('div', { class: 'card result', role: 'dialog', 'aria-label': '結果' }); this.status = h('p', { class: 'send', role: 'status' });
    this.acts = h('div', { class: 'acts' }, button('もう一度', retry, 'main'), h('div', { class: 'row' }, this.rank = button('ランキング', () => ui.open('ranking')), this.choose = button('コースを選ぶ', choose), button('タイトルへ', quit, 'plain')));
    this.el = h('section', { class: 'modal' }, this.box);
  }
  show({ summary, stages, isBest, practice }) {
    this.rank.hidden = !!practice; this.choose.hidden = !practice; const from = practice ? practice.from : 0;
    this.box.replaceChildren(...[h('h2', { class: summary.clearedAll ? 'clear' : 'over' }, summary.clearedAll ? 'GAME CLEAR' : 'GAME OVER'), practice && h('p', { class: 'prac' }, `練習　${practice.course.name}`),
      h('p', { class: 'score' }, h('b', {}, String(summary.destroyed)), h('span', {}, ` / ${(stages.length - from) * 9}枚`)), summary.clearedAll && h('p', { class: 'left' }, `残り${summary.ballsLeft}球`), isBest && h('p', { class: 'best' }, '自己ベスト更新！'),
      h('div', { class: 'stages' }, stages.map((_, i) => { const r = summary.stageResults.find((x) => x.stage === i + 1); return h('div', { class: r ? '' : 'none' }, h('span', {}, `STAGE ${i + 1}`), grid(r ? r.destroyed : 0), h('b', {}, r ? (r.cleared ? 'CLEAR' : `${r.destroyed}枚`) : '−')); })), this.status, this.acts].filter(Boolean));
  }
  setStatus(t, kind = '') { this.status.textContent = t; this.status.className = 'send ' + kind; }
}
