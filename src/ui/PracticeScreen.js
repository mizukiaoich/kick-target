import { h, button } from './dom.js';
import { page } from './UI.js';
import { courses } from '../../shared/courses.js';
// 仕掛けつきコースの練習。記録はどこにも送らない
export class PracticeScreen {
  constructor({ ui, start }) {
    this.from = 1; this.id = null;
    this.seg = courses[0].stages.map((_, i) => h('button', { type: 'button', 'aria-label': `STAGE ${i + 1} から`, onclick: () => { this.from = i; this.sync(); } }, String(i + 1)));
    this.items = courses.map((c) => h('button', { type: 'button', onclick: () => start({ course: c, from: this.from }) }, h('span', {}, h('b', {}, c.name), h('small', {}, c.about)), h('i', { 'aria-hidden': 'true' }, '遊ぶ')));
    this.el = page('練習', () => ui.back(), h('p', { class: 'lead' }, 'いろいろな仕掛けのコースで遊べます。ランキングや自己ベストには関係しません。'),
      h('div', { class: 'note' }, h('div', { class: 'line' }, h('span', {}, '開始ステージ'), h('div', { class: 'seg', role: 'group', 'aria-label': '開始ステージ' }, this.seg)), h('p', { class: 'hint' }, '仕掛けはステージ2から登場します。')),
      h('div', { class: 'courses' }, this.items));
    this.sync();
  }
  sync() { this.seg.forEach((b, i) => b.setAttribute('aria-pressed', String(i === this.from))); }
}
