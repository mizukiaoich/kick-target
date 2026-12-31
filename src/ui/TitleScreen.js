import { h, button } from './dom.js';
import { formatPeriod } from './format.js';
export class TitleScreen {
  constructor({ ui, player, start, best, period }) {
    this.period = period; this.best = best; this.player = player;
    this.info = h('p', { class: 'period' }); this.me = h('p', { class: 'me' });
    this.el = h('section', { class: 'title' },
      h('div', { class: 'logo' }, h('h1', { 'aria-label': 'キックターゲット' }, h('span', {}, 'キック'), h('span', {}, 'ターゲット')), h('p', {}, '9枚のパネルをねらいうて！')),
      h('div', { class: 'menu' }, this.me, button('ゲームスタート', start, 'main big'), button('練習', () => ui.open('practice'), 'practice'),
        h('div', { class: 'row three' }, button('ランキング', () => ui.open('ranking')), button('遊び方', () => ui.open('howto')), button('設定', () => ui.open('settings', { from: 'title' }))), this.info));
  }
  show() {
    const b = this.best(); this.me.textContent = this.player.nickname ? `${this.player.nickname}${b ? `　自己ベスト ${b.destroyed}枚${b.clearedAll ? `・CLEAR${b.ballsLeft != null ? `・残り${b.ballsLeft}球` : ''}` : ''}` : ''}` : '';
    const p = this.period(); this.info.textContent = p ? `今週のランキング ${formatPeriod(p)}` : this.player.api.enabled ? 'ランキングはオンライン時に参加できます' : 'オンラインランキングは準備中です';
  }
  resume() { this.show(); }
}
