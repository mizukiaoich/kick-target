import { h, button } from './dom.js';
export class PauseScreen {
  constructor({ ui, resume, quit }) {
    this.floating = true;
    this.el = h('section', { class: 'modal' }, h('div', { class: 'card small', role: 'dialog', 'aria-label': '一時停止' }, h('h2', {}, '一時停止'),
      button('ゲームに戻る', resume, 'main'), button('サウンド・画面設定', () => ui.open('settings', { from: 'pause' })),
      button('タイトルに戻る', async () => { if (await ui.confirm('タイトルに戻りますか？', '今のプレイはここで終わり、記録は残りません。', 'タイトルに戻る')) quit(); }, 'plain')));
  }
}
