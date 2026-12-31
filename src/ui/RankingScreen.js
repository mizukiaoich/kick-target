import { h, button } from './dom.js';
import { page } from './UI.js';
import { formatPeriod, countdown, jst } from './format.js';
const EVERY = 30000;
const res = (r) => h('span', { class: 'res ' + (r.clearedAll ? 'clear' : '') }, r.clearedAll ? 'CLEAR' : 'GAME OVER');
const num = (r) => h('b', { class: 'num' }, String(r.destroyed), h('small', {}, '枚'), r.clearedAll && r.ballsLeft != null && h('span', { class: 'left' }, `残り${r.ballsLeft}球`));
const row = (r) => h('li', { class: `${r.rank <= 3 ? 'top r' + r.rank : ''} ${r.mine ? 'mine' : ''}` }, h('b', { class: 'rank' }, String(r.rank)), h('span', { class: 'nick' }, r.nickname), res(r), num(r));
const meRow = (m, none) => m ? [h('b', { class: 'rank' }, `${m.rank}位`), h('span', { class: 'nick' }, m.nickname), res(m), num(m)] : [h('span', {}, none)];

export class RankingScreen {
  constructor({ ui, player, onPeriod }) {
    this.ui = ui; this.api = player.api; this.onPeriod = onPeriod; this.data = null;
    this.head = h('p', { class: 'when' }); this.clock = h('p', { class: 'clock' }); this.msg = h('p', { class: 'msg', role: 'status' }); this.list = h('ol', { class: 'rank' }); this.me = h('div', { class: 'myrank' });
    this.reload = button('更新', () => this.load(), 'mini');
    this.el = page('週間ランキング', () => ui.back(), h('div', { class: 'rhead' }, h('div', {}, this.head, this.clock), this.reload), this.msg, this.list, this.pastBtn = button('過去のランキング', () => ui.open('past'), 'plain')); this.el.append(this.me);
  }
  show() { this.stop(); if (!this.api.enabled) { this.head.textContent = 'オンラインランキングは準備中です'; this.msg.textContent = 'ゲームはこのまま遊べます。自己ベストはタイトル画面に表示されます。'; this.reload.hidden = this.pastBtn.hidden = this.me.hidden = true; return; } this.load(); this.poll = setInterval(() => { if (!document.hidden) this.load(); }, EVERY); this.tick = setInterval(() => this.time(), 1000); }
  resume() { this.show(); }
  stop() { clearInterval(this.poll); clearInterval(this.tick); }
  hide() { this.stop(); }
  time() {
    if (!this.data) return; const now = Date.now() + this.skew, left = this.data.period.endsAt - now; this.clock.textContent = left > 0 ? `終了まで ${countdown(left)}` : '集計中…';
    if (left <= -90000 && !this.closing) { this.closing = true; const p = this.data.period; this.ui.open('past', { period: p, final: true }); this.data = null; }
  }
  async load() {
    if (this.busy) return; this.busy = this.reload.disabled = true; if (!this.data) this.msg.textContent = '読み込み中…';
    try { const d = await this.api.current(); this.data = d; this.closing = false; this.skew = d.now - Date.now(); this.onPeriod(d.period); this.msg.textContent = d.top.length ? '' : 'まだ記録がありません。最初の挑戦者になろう！'; this.head.textContent = formatPeriod(d.period); this.list.replaceChildren(...d.top.map(row)); this.me.replaceChildren(...meRow(d.me, '今週の記録はまだありません')); this.time(); }
    catch (e) { this.msg.textContent = this.data ? `更新できませんでした。前回の結果を表示しています。` : e.message; } finally { this.busy = this.reload.disabled = false; }
  }
}

export class PastScreen {
  constructor({ ui, player }) { this.ui = ui; this.api = player.api; this.title = null; this.wrap = h('div'); this.me = h('div', { class: 'myrank', hidden: true }); this.el = page('過去のランキング', () => (this.detail && !this.final ? this.show() : ui.back()), this.wrap); this.el.append(this.me); this.h1 = this.el.querySelector('h1'); }
  async show(arg) {
    this.detail = false; this.final = false; this.me.hidden = true; if (arg?.period) return this.open(arg.period, arg.final);
    this.h1.textContent = '過去のランキング'; this.wrap.replaceChildren(h('p', { class: 'msg' }, '読み込み中…'));
    try { const { periods } = await this.api.past(); if (this.detail) return; this.wrap.replaceChildren(periods.length ? h('div', { class: 'weeks' }, periods.map((p) => h('button', { type: 'button', onclick: () => this.open(p) }, h('span', {}, formatPeriod(p)), h('small', {}, p.me ? `あなた ${p.me.rank}位 ${p.me.destroyed}枚` : '記録なし')))) : h('p', { class: 'msg' }, '終了したランキングはまだありません。')); } catch (e) { this.wrap.replaceChildren(h('p', { class: 'msg' }, e.message)); }
  }
  async open(p, final) {
    this.detail = true; this.final = final; this.h1.textContent = final ? '最終結果' : '過去のランキング'; this.wrap.replaceChildren(h('p', { class: 'msg' }, '読み込み中…'));
    try { const d = await this.api.pastDetail(p.periodId); this.wrap.replaceChildren(h('div', { class: 'rhead' }, h('div', {}, h('p', { class: 'when' }, formatPeriod(d.period)), h('p', { class: 'clock' }, final ? `次のランキングは ${jst(d.period.endsAt, true)} に開始` : '終了しました'))), h('ol', { class: 'rank' }, d.top.map(row))); this.me.hidden = false; this.me.replaceChildren(...meRow(d.me, 'この週の記録はありません')); } catch (e) { this.wrap.replaceChildren(h('p', { class: 'msg' }, e.message)); }
  }
}
