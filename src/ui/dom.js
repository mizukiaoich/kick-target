// 小さなDOMヘルパー。文字は必ず textContent で入れる。
export function h(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k in e && k !== 'list') e[k] = v; else e.setAttribute(k, v === true ? '' : v);
  }
  e.append(...kids.flat(9).filter((x) => x != null && x !== false)); return e;
}
export const button = (label, onclick, cls = '') => h('button', { type: 'button', class: 'btn ' + cls, onclick }, label);
export function grid(filled, total = 9) { return h('span', { class: 'grid9', 'aria-hidden': 'true' }, Array.from({ length: total }, (_, i) => h('i', { class: (Array.isArray(filled) ? filled[i] : i < filled) ? 'on' : '' }))); }
