import { h, button } from './dom.js';
// 画面の切り替え・お知らせ・確認ダイアログ
export class UI {
  constructor(root, audio) {
    this.root = root; this.screens = {}; this.stack = [];
    this.toastBox = h('div', { class: 'toast', role: 'status' }); root.append(this.toastBox);
    root.addEventListener('click', (e) => { if (e.target.closest('button')) audio.play('button'); });
  }
  add(name, screen) { this.screens[name] = screen; screen.el.classList.add('screen'); screen.el.hidden = true; this.root.insertBefore(screen.el, this.toastBox); }
  // 表示中のものを全部閉じて切り替える
  go(name, arg) { while (this.stack.length) this.hideTop(); if (name) this.open(name, arg); }
  // 今の画面の上に重ねる
  open(name, arg) { const top = this.stack.at(-1); if (top && !this.screens[name].floating) this.screens[top].el.hidden = true; this.stack.push(name); const s = this.screens[name]; s.el.hidden = false; s.show?.(arg); s.el.querySelector('.body')?.scrollTo(0, 0); }
  back() { this.hideTop(); const top = this.stack.at(-1); if (top) { this.screens[top].el.hidden = false; this.screens[top].resume?.(); } }
  hideTop() { const n = this.stack.pop(); if (n) { this.screens[n].el.hidden = true; this.screens[n].hide?.(); } }
  toast(msg) { this.toastBox.textContent = msg; this.toastBox.classList.add('on'); clearTimeout(this.tt); this.tt = setTimeout(() => this.toastBox.classList.remove('on'), 4200); }
  confirm(title, text, yes) {
    return new Promise((done) => {
      const close = (v) => { box.remove(); done(v); };
      const box = h('div', { class: 'modal' }, h('div', { class: 'card small', role: 'alertdialog', 'aria-label': title }, h('h2', {}, title), h('p', {}, text), h('div', { class: 'row' }, button('やめる', () => close(false), 'plain'), button(yes, () => close(true), 'main'))));
      this.root.append(box); box.querySelector('button').focus();
    });
  }
}
export const page = (title, onBack, ...body) => h('section', { class: 'page' }, h('header', {}, button('もどる', onBack, 'back'), h('h1', {}, title)), h('div', { class: 'body' }, h('div', { class: 'inner' }, body)));
