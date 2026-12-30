const J = 9 * 3600e3, W = ['日', '月', '火', '水', '木', '金', '土'];
export const jst = (ms, time = false) => { const d = new Date(ms + J); const s = `${d.getUTCMonth() + 1}/${d.getUTCDate()}(${W[d.getUTCDay()]})`; return time ? `${s} ${d.getUTCHours()}:${String(d.getUTCMinutes()).padStart(2, '0')}` : s; };
export const formatPeriod = (p) => `${jst(p.startsAt)}〜${jst(p.endsAt - 1)}`;
export const countdown = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)), d = Math.floor(s / 86400), p = (n) => String(n).padStart(2, '0'); return `${d ? d + '日 ' : ''}${p(Math.floor(s / 3600) % 24)}:${p(Math.floor(s / 60) % 60)}:${p(s % 60)}`; };
