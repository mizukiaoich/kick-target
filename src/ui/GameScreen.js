import { h, button, grid } from './dom.js';
export class GameScreen {
  constructor({ pause }) {
    this.stage = h('b', { class: 'stage' }); this.balls = h('b'); this.left = h('b'); this.total = h('b'); this.grid = h('div', { class: 'g' });
    this.label = h('div', { class: 'break', 'aria-live': 'polite' }); this.banner = h('div', { class: 'banner', 'aria-live': 'assertive' }); this.guide = h('p', { class: 'guide' }); this.chip = h('p', { class: 'chip', hidden: true });
    this.el = h('section', { class: 'game' },
      h('div', { class: 'hud' }, this.stage, this.grid, h('dl', {}, h('div', {}, h('dt', {}, 'ボール'), h('dd', {}, h('small', {}, '残り'), this.balls)), h('div', {}, h('dt', {}, 'パネル'), h('dd', {}, h('small', {}, '残り'), this.left, ' / 9')), h('div', {}, h('dt', {}, '累計'), h('dd', {}, this.total, '枚'))), h('button', { type: 'button', class: 'pause', 'aria-label': '一時停止', onclick: pause }, h('i'), h('i'))),
      this.label, this.banner, this.guide, this.chip);
  }
  // 練習中の印と、今の仕掛けの表示
  setStage(st, practice) {
    const wind = st.wind ? `${st.wind > 0 ? '→' : '←'} 風 ${Math.abs(st.wind)}` : '', t = [practice && '練習', wind, st.mirror && '左右逆転', st.flip && '上下逆転'].filter(Boolean);
    this.chip.hidden = !t.length; this.chip.replaceChildren(...t.map((x) => h('span', {}, x))); this.el.classList.toggle('flip', !!st.flip);
  }
  update(core) {
    this.stage.textContent = `STAGE ${core.stageIndex + 1}`; this.balls.textContent = core.balls; this.left.textContent = core.remaining; this.total.textContent = core.total;
    this.balls.parentElement.classList.toggle('low', core.balls <= 2); this.grid.replaceChildren(grid(core.panels));
  }
  breakLabel(n) { this.label.replaceChildren(h('span', { class: 'n' + Math.min(n, 4) }, h('b', {}, String(n)), n === 1 ? 'PANEL' : 'PANELS')); }
  clearLabel() { this.label.replaceChildren(); }
  showBanner(kind, title, lines = []) { this.banner.className = 'banner on ' + kind; this.banner.replaceChildren(h('strong', {}, title), ...lines.map((l) => h('span', {}, l))); }
  hideBanner() { this.banner.className = 'banner'; this.banner.replaceChildren(); }
  setGuide(t) { this.guide.textContent = t; this.guide.classList.toggle('on', !!t); }
  hide() { this.clearLabel(); this.hideBanner(); this.setGuide(''); }
}
