import { h, button } from './dom.js';
import { page } from './UI.js';
export class SettingsScreen {
  constructor({ ui, settings, changed, player, quit, adopt }) {
    this.ui = ui; this.s = settings; this.player = player; this.adopt = adopt; this.inputs = {};
    const sw = (key, label) => { const i = this.inputs[key] = h('input', { type: 'checkbox', id: 's-' + key, role: 'switch', onchange: () => { settings[key] = i.checked; this.sync(); changed(key); } }); return h('label', { class: 'line', htmlFor: 's-' + key }, h('span', {}, label), i); };
    const vol = (key, on, label) => { const i = this.inputs[key] = h('input', { type: 'range', min: 0, max: 100, step: 5, id: 's-' + key, 'aria-label': label, oninput: () => { settings[key] = +i.value; this.sync(); changed(key); } }); return h('div', { class: 'line vol', 'data-on': on }, h('span', {}, label), i, h('output', { id: 'o-' + key })); };
    const range = this.inputs.screenSize = h('input', { type: 'range', min: 70, max: 100, step: 5, id: 's-screenSize', 'aria-label': '画面の大きさ', oninput: () => { settings.screenSize = +range.value; this.sync(); }, onchange: () => changed('screenSize') });
    this.pos = ['top', 'bottom'].map((v) => h('button', { type: 'button', onclick: () => { settings.hudPosition = v; this.sync(); changed('hudPosition'); } }, v === 'top' ? '上' : '下'));
    const display = h('div', { class: 'note' }, h('h2', {}, '画面'), h('div', { class: 'line' }, h('span', {}, 'ステージ情報の位置'), h('div', { class: 'seg', role: 'group', 'aria-label': 'ステージ情報の位置' }, this.pos)),
      h('div', { class: 'line vol' }, h('span', {}, '画面の大きさ'), range, h('output')), h('p', { class: 'hint' }, '下が見切れるときは、画面の大きさを小さくしてください。'));
    const account = this.account = h('div', { class: 'note' }, h('h2', {}, 'プレイヤー'),
      h('div', { class: 'line' }, this.name = h('span'), button('変更', () => ui.open('nickname', { value: player.nickname, done: () => this.show(this.arg) }), 'mini')),
      h('div', { class: 'sub' }, h('h3', {}, '機種変更の引き継ぎ'), h('p', {}, '今の端末でコードを発行し、新しい端末で入力します。期限はなく、使えるのは1回だけです。'),
        this.issueBtn = button('引き継ぎコードを発行', () => this.issue()), this.codeBox = h('div', { class: 'code', hidden: true }),
        h('form', { class: 'redeem', onsubmit: (e) => { e.preventDefault(); this.redeem(); } }, h('label', { htmlFor: 'code' }, '引き継ぎコードを入力'), this.code = h('input', { id: 'code', type: 'text', autocomplete: 'off', autocapitalize: 'characters', spellcheck: false, placeholder: 'XXXX-XXXX-XXXX-XXXX-XXXX' }), this.redeemBtn = h('button', { type: 'submit', class: 'btn' }, 'この端末に引き継ぐ')), this.err = h('p', { class: 'err', role: 'alert' })));
    this.el = page('設定', () => ui.back(), h('div', { class: 'note' }, h('h2', {}, 'サウンド'), sw('bgmOn', 'BGM'), vol('bgmVolume', 'bgmOn', 'BGMの音量'), sw('seOn', '効果音'), vol('seVolume', 'seOn', '効果音の音量'), sw('vibration', '振動'), h('p', { class: 'hint' }, 'vibrate' in navigator ? '' : 'この端末のブラウザは振動に対応していません。')), display, account,
      this.legal = button('データとプライバシー', () => ui.open('legal'), 'plain'), this.home = button('タイトルに戻る', quit, 'plain'));
  }
  sync() { this.pos.forEach((b, i) => b.setAttribute('aria-pressed', String(this.s.hudPosition === ['top', 'bottom'][i]))); for (const [k, i] of Object.entries(this.inputs)) { if (i.type === 'checkbox') i.checked = this.s[k]; else { i.value = this.s[k]; const on = i.closest('[data-on]'); i.disabled = !!on && !this.s[on.dataset.on]; i.nextElementSibling.textContent = this.s[k]; } } }
  show(arg) { this.arg = arg; const p = arg?.from === 'pause'; this.account.hidden = this.legal.hidden = this.home.hidden = p; this.name.textContent = this.player.nickname || '未登録'; this.err.textContent = ''; this.codeBox.hidden = true; this.sync(); }
  resume() { this.name.textContent = this.player.nickname; }
  async issue() {
    this.err.textContent = '';
    if (this.issued && !(await this.ui.confirm('コードを再発行しますか？', '前に発行したコードは使えなくなります。', '再発行する'))) return;
    this.issueBtn.disabled = true;
    try {
      await this.player.ensureRegistered(); const { code } = await this.player.api.issueCode({ ...this.s }); this.issued = true;
      const copy = button('コピー', async () => { try { await navigator.clipboard.writeText(code); copy.textContent = 'コピーしました'; } catch { this.ui.toast('コピーできませんでした。長押しで選択してください。'); } }, 'mini');
      this.codeBox.replaceChildren(h('b', {}, code), copy, h('p', {}, 'このコードを知っている人は誰でも引き継げます。人に見せないでください。')); this.codeBox.hidden = false;
    } catch (e) { this.err.textContent = e.message; } finally { this.issueBtn.disabled = false; }
  }
  async redeem() {
    this.err.textContent = ''; const code = this.code.value.trim(); if (!code) { this.err.textContent = 'コードを入力してください。'; return; }
    if (!(await this.ui.confirm('この端末に引き継ぎますか？', 'この端末の今のプレイヤーは、引き継ぐプレイヤーに置き換わります。元の端末からはランキングに送信できなくなります。', '引き継ぐ'))) return;
    this.redeemBtn.disabled = true;
    try { const r = await this.player.api.redeem(code); await this.adopt(r); this.code.value = ''; this.show(this.arg); this.ui.toast(`${r.nickname} さんのデータを引き継ぎました。`); } catch (e) { this.err.textContent = e.message; } finally { this.redeemBtn.disabled = false; }
  }
}
