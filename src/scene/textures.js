import * as THREE from 'three';
// 画像素材はすべて実行時に描く。外部画像は使わない。
export function canvasTexture(w, h, draw, { repeat, color = true } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
}

export function ballTexture() {
  const g = (1 + Math.sqrt(5)) / 2, V = [];
  for (const a of [-1, 1]) for (const b of [-g, g]) V.push([0, a, b], [a, b, 0], [b, 0, a]);
  const n = Math.hypot(1, g);
  return canvasTexture(512, 256, (ctx, w, h) => {
    const img = ctx.createImageData(w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const th = (y + 0.5) / h * Math.PI, ph = (x + 0.5) / w * Math.PI * 2;
      const d = [-Math.cos(ph) * Math.sin(th), Math.cos(th), Math.sin(ph) * Math.sin(th)];
      let m1 = -1, m2 = -1;
      for (const v of V) { const k = (d[0] * v[0] + d[1] * v[1] + d[2] * v[2]) / n; if (k > m1) { m2 = m1; m1 = k; } else if (k > m2) m2 = k; }
      let c = [255, 255, 250];
      if (m1 - m2 < 0.022) c = [176, 190, 196];
      if (m1 > 0.935) c = [16, 58, 74];
      if (m1 > 0.985) c = [255, 122, 26];
      img.data.set([...c, 255], (y * w + x) * 4);
    }
    ctx.putImageData(img, 0, 0);
  });
}

export const turfTexture = () => canvasTexture(256, 1024, (ctx, w, h) => {
  for (let i = 0; i < 8; i++) { ctx.fillStyle = i % 2 ? '#3fa546' : '#4db852'; ctx.fillRect(0, i * h / 8, w, h / 8); }
  for (let i = 0; i < 9000; i++) {
    ctx.fillStyle = Math.random() < 0.5 ? 'rgba(20,80,30,.13)' : 'rgba(210,255,170,.11)';
    ctx.fillRect(Math.random() * w, Math.random() * h, 1.5, 5);
  }
}, { repeat: [10, 2] });

export const netTexture = (rx, ry) => canvasTexture(64, 64, (ctx, w) => {
  ctx.strokeStyle = 'rgba(255,255,255,.95)'; ctx.lineWidth = 7;
  ctx.strokeRect(0, 0, w, w);
}, { repeat: [rx, ry] });

export const crowdTexture = () => canvasTexture(1024, 256, (ctx, w, h) => {
  ctx.fillStyle = '#23566b'; ctx.fillRect(0, 0, w, h);
  const cols = ['#ffd02e', '#ff7a1a', '#ffffff', '#5cc3f0', '#f2493d', '#bfe6f5', '#ffe9b8'];
  for (let row = 0; row < 9; row++) {
    const y = 14 + row * 28;
    ctx.fillStyle = 'rgba(8,34,46,.35)'; ctx.fillRect(0, y + 14, w, 5);
    for (let x = (row % 2) * 9; x < w; x += 19) {
      if (Math.random() < 0.12) continue;
      const j = Math.random() * 4;
      ctx.fillStyle = cols[(Math.random() * cols.length) | 0]; ctx.beginPath(); ctx.roundRect(x, y + 3 - j, 13, 15, 5); ctx.fill();
      ctx.fillStyle = ['#f3c79d', '#d99a6c', '#8d5a3a'][(Math.random() * 3) | 0]; ctx.beginPath(); ctx.arc(x + 6.5, y - 2 - j, 5, 0, 7); ctx.fill();
    }
  }
});

export const boardTexture = () => canvasTexture(2048, 128, (ctx, w, h) => {
  const seg = w / 4, bg = ['#ffd02e', '#0f3f52', '#ff7a1a', '#ffffff'], fg = ['#0f3f52', '#ffffff', '#ffffff', '#0f3f52'];
  const words = ['KICK TARGET', 'ねらえ 9まい！', 'PANEL BREAK', 'ナイスシュート'];
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  words.forEach((t, i) => { ctx.fillStyle = bg[i]; ctx.fillRect(i * seg, 0, seg, h); ctx.fillStyle = fg[i]; ctx.font = '72px "RocknRoll One", sans-serif'; ctx.fillText(t, (i + 0.5) * seg, h / 2 + 4, seg - 40); });
});

export const panelFace = (n, color) => canvasTexture(256, 160, (ctx, w, h) => {
  const g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(255,255,255,.5)'); g.addColorStop(0.5, 'rgba(255,255,255,.08)'); g.addColorStop(1, 'rgba(0,0,0,.12)');
  ctx.fillStyle = color; ctx.fillRect(0, 0, w, h); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 7; ctx.beginPath(); ctx.roundRect(13, 13, w - 26, h - 26, 16); ctx.stroke();
  ctx.font = '104px "RocknRoll One", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  ctx.strokeStyle = '#103a4a'; ctx.lineWidth = 18; ctx.strokeText(n, w / 2, h / 2 + 5);
  ctx.fillStyle = '#fff'; ctx.fillText(n, w / 2, h / 2 + 5);
});

export const stripeTexture = (a, b) => canvasTexture(64, 256, (ctx, w, h) => {
  ctx.fillStyle = a; ctx.fillRect(0, 0, w, h); ctx.fillStyle = b;
  for (const y of [60, 128, 196]) ctx.fillRect(0, y - 15, w, 30);
});

export const chevronTexture = () => canvasTexture(256, 160, (ctx, w, h) => {
  ctx.fillStyle = '#ffd02e'; ctx.fillRect(0, 0, w, h); ctx.fillStyle = '#103a4a';
  for (let x = -h; x < w + h; x += 72) { ctx.beginPath(); ctx.moveTo(x, h); ctx.lineTo(x + h, 0); ctx.lineTo(x + h + 34, 0); ctx.lineTo(x + 34, h); ctx.fill(); }
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 14; ctx.strokeRect(0, 0, w, h);
});

export const blobTexture = () => canvasTexture(64, 64, (ctx) => {
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 31); g.addColorStop(0, 'rgba(4,40,20,.75)'); g.addColorStop(0.55, 'rgba(4,40,20,.45)'); g.addColorStop(1, 'rgba(4,40,20,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 64);
});
