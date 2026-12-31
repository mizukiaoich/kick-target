import { h, button } from './dom.js';
import { page } from './UI.js';
import { gameConfig } from '../../shared/gameConfig.js';
import { checkNickname } from '../../shared/nickname.js';

const flick = (d, dot) => `<svg viewBox="0 0 120 120" aria-hidden="true"><rect width="120" height="120" rx="14" fill="#4db852"/><path d="M26 58V16h68v42" fill="none" stroke="#fff" stroke-width="5"/><g fill="#1c8fe6"><rect x="33" y="22" width="16" height="10"/><rect x="71" y="22" width="16" height="10"/><rect x="52" y="36" width="16" height="10"/></g><g fill="#ffc21f"><rect x="52" y="22" width="16" height="10"/><rect x="33" y="36" width="16" height="10"/><rect x="71" y="36" width="16" height="10"/></g><path d="${d}" fill="none" stroke="#103a4a" stroke-width="5" stroke-linecap="round" stroke-dasharray="1 9"/>${dot}<circle cx="60" cy="100" r="11" fill="#fff" stroke="#103a4a" stroke-width="4"/></svg>`;
const item = (svg, t, d) => { const a = h('div', { class: 'how' }); a.innerHTML = svg; a.append(h('div', {}, h('h2', {}, t), h('p', {}, d))); return a; }; // svg は上の固定文字列だけ
const head = (x, y) => `<circle cx="${x}" cy="${y}" r="6" fill="#ff7a1a" stroke="#fff" stroke-width="3"/>`;
export class HowToScreen {
  constructor({ ui }) {
    this.el = page('遊び方', () => ui.back(),
      item(flick('M60 84V46', head(60, 42)), 'ボールから上へフリック', 'ボールの近くに指を置き、はらうように上へ。離した瞬間にシュートします。PCはマウスでドラッグします。'),
      item(flick('M60 84L84 32', head(85, 30)), '方向と長さで狙う', 'フリックした方向へ飛びます。短いと低く、長いと高く飛び、すばやくはらうほど速い球になります。'),
      item(flick('M64 84C100 66 92 38 62 28', head(60, 27)), '曲げるとカーブ', '弧を描くようにフリックすると、その形に沿って曲がります。障害物をよけて回り込めます。'),
      item(flick('M60 84V40', head(60, 34)), '境目で同時破壊', 'パネルの境目に当てると2枚、4枚の角が集まる所なら最大4枚を一度に割れます。'),
      h('div', { class: 'note' }, h('h2', {}, 'ルール'), h('ul', {}, [`最初のボールは${gameConfig.balls.initial}球。ステージクリアごとに${gameConfig.balls.refillPerClear}球増え、余った球は次へ持ち越します。`, '9枚すべて割るとクリア。全4ステージ、合計36枚です。', '障害物に当たると弾かれます。動く障害物はタイミングを見て。', 'ボールがなくなると終了。時間制限はありません。', 'ランキングは、全クリアした人が上位です。全クリア同士は残ったボールが多い順、それ以外は割った枚数の順です。'].map((t) => h('li', {}, t)))));
  }
}

export class NicknameScreen {
  constructor({ ui, save }) {
    this.floating = true; this.save = save; this.ui = ui;
    this.input = h('input', { id: 'nickname', type: 'text', maxLength: 24, autocomplete: 'off', enterKeyHint: 'done', placeholder: '2〜12文字' });
    this.err = h('p', { class: 'err', role: 'alert' }); this.head = h('h2'); this.ok = h('button', { type: 'submit', class: 'btn main' }, '決定'); this.cancel = button('やめる', () => ui.back(), 'plain');
    this.el = h('section', { class: 'modal' }, h('form', { class: 'card small', onsubmit: (e) => { e.preventDefault(); this.submit(); } }, this.head, h('label', { htmlFor: 'nickname' }, 'ランキングに表示される名前です。日本語と英数字が使え、あとから変更できます。本名は避けてください。'), this.input, this.err, this.ok, this.cancel));
  }
  show({ value = '', first, done } = {}) { this.first = first; this.done = done; this.head.textContent = first ? 'ニックネームを決めよう' : 'ニックネーム変更'; this.cancel.hidden = !!first; this.input.value = value; this.err.textContent = ''; if (!first) this.input.focus(); }
  async submit() {
    if (this.ok.disabled) return;
    const c = checkNickname(this.input.value); if (!c.ok) { this.err.textContent = c.message; return; }
    this.ok.disabled = true; try { await this.save(c.name, this.first); this.input.blur(); this.ui.back(); this.done?.(); } catch (e) { this.err.textContent = e.message; } finally { this.ok.disabled = false; }
  }
}

export class LegalScreen {
  constructor({ ui }) {
    const p = (t) => h('p', {}, t), t2 = (t) => h('h2', {}, t);
    this.el = page('データとプライバシー', () => ui.back(), h('div', { class: 'note' },
      t2('この端末に保存するもの'), p('ニックネーム、音と振動の設定、自己ベスト、送信待ちの記録、ランキング参加用の認証情報。ブラウザのサイトデータを消すと失われます。'),
      t2('サーバーに送るもの'), p('ニックネーム、プレイ結果、シュート入力の記録(不正な記録の検査に使います)。引き継ぎコードを発行したときは、音と振動の設定も送ります。メールアドレスやパスワードは集めません。'),
      t2('公開されるもの'), p('順位、ニックネーム、破壊枚数、CLEAR / GAME OVER だけです。'),
      t2('保存期間'), p('週間ランキングの結果は期限を決めずに保存します。検査用の詳しい記録は約5週間で消します。'),
      t2('アクセス情報'), p('ゲームの配信に GitHub Pages、ランキングに Cloudflare を使っており、接続元のIPアドレスなどが各社で処理されます。短時間の連続アクセスを防ぐため、IPアドレスを一時的に使いますが、データベースには保存しません。'),
      ...(import.meta.env.VITE_SINGLE ? [] : [h('p', {}, h('a', { href: './privacy.html', target: '_blank', rel: 'noopener' }, 'プライバシーポリシー'), ' / ', h('a', { href: './terms.html', target: '_blank', rel: 'noopener' }, '利用規約'))])));
  }
}
