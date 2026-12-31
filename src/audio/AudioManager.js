// BGMも効果音もこの場で合成する自作音源。音声ファイルは使わない。
const N = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const hz = (s) => { const m = /^([A-G])(#?)(\d)$/.exec(s); return 440 * 2 ** ((N[m[1]] + (m[2] ? 1 : 0) + (+m[3] + 1) * 12 - 69) / 12); };
// 1文字列 = 1小節ぶん(8分音符×8)。'-' は休み。
const TUNES = {
  title: { bpm: 118, lead: ['G4 - C5 - E5 - D5 C5', 'A4 - C5 - F5 - E5 D5', 'G4 - B4 - D5 - G5 F5', 'E5 - C5 - D5 - - -'], bass: ['C2', 'F2', 'G2', 'C2'], drum: 'k-h-s-hh' },
  game: { bpm: 138, lead: ['E5 - E5 G5 - E5 D5 -', 'C5 - D5 - A4 - - -', 'F5 - F5 A5 - G5 F5 -', 'D5 - E5 - G4 - - -', 'E5 - G5 - C5 - B4 -', 'A4 - C5 - E5 - D5 -', 'F4 - A4 C5 - D5 - F5', 'E5 - D5 - C5 - - -'], bass: ['C2', 'A1', 'F2', 'G2', 'C2', 'A1', 'F2', 'G2'], drum: 'khshkhsh' },
  result: { bpm: 96, lead: ['C5 - - G4 E5 - - -', 'D5 - - A4 F5 - - -', 'E5 - D5 - B4 - G4 -', 'C5 - - - - - - -'], bass: ['C2', 'F2', 'G2', 'C2'], drum: 'k---s---' },
};

export class AudioManager {
  constructor(settings) {
    this.s = settings; this.ctx = null; this.want = null; this.playing = null;
    // ブラウザの自動再生制限: 最初の操作で音を有効にする
    const unlock = () => { this.init(); if (this.ctx?.state !== 'running') this.ctx?.resume().catch(() => {}); };
    for (const e of ['pointerup', 'touchend', 'keydown', 'click']) addEventListener(e, unlock, { capture: true, passive: true });
  }
  init() {
    if (this.ctx) return;
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    try {
      this.ctx = new C(); this.bgm = this.ctx.createGain(); this.se = this.ctx.createGain();
      const lim = this.ctx.createDynamicsCompressor(); this.bgm.connect(lim); this.se.connect(lim); lim.connect(this.ctx.destination);
      const buf = this.ctx.createBuffer(1, this.ctx.sampleRate, this.ctx.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; this.noiseBuf = buf;
      this.apply(); if (this.want) this.music(this.want);
    } catch { this.ctx = null; }
  }
  apply() {
    if (!this.ctx) return; const t = this.ctx.currentTime;
    this.bgm.gain.setTargetAtTime(this.s.bgmOn ? (this.s.bgmVolume / 100) * 0.3 : 0, t, 0.03);
    this.se.gain.setTargetAtTime(this.s.seOn ? (this.s.seVolume / 100) * 0.8 : 0, t, 0.02);
  }
  tone(f, t, len, { type = 'triangle', vol = 0.3, to, bus = this.se } = {}) {
    const o = this.ctx.createOscillator(), g = this.ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0008, t + len); o.connect(g); g.connect(bus); o.start(t); o.stop(t + len + 0.02);
  }
  noise(t, len, { f = 2000, type = 'bandpass', vol = 0.3, q = 0.8, bus = this.se } = {}) {
    const n = this.ctx.createBufferSource(), b = this.ctx.createBiquadFilter(), g = this.ctx.createGain(); n.buffer = this.noiseBuf; b.type = type; b.frequency.value = f; b.Q.value = q;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + len); n.connect(b); b.connect(g); g.connect(bus); n.start(t, Math.random() * 0.4, len + 0.02);
  }
  play(name, k = 1) {
    if (!this.ctx || this.ctx.state !== 'running' || !this.s.seOn) return;
    const t = this.ctx.currentTime + 0.001, seq = (a, st, len, o) => a.forEach((n, i) => this.tone(hz(n), t + i * st, len, o));
    switch (name) {
      case 'shoot': this.tone(170, t, 0.13, { type: 'sine', to: 55, vol: 0.9 }); this.noise(t, 0.07, { f: 1300, vol: 0.5 }); this.noise(t + 0.03, 0.3, { f: 700, vol: 0.12 }); break;
      case 'hit': this.tone(620, t, 0.07, { type: 'square', to: 240, vol: 0.18 }); break;
      case 'break': this.noise(t, 0.28, { f: 3600, type: 'highpass', vol: 0.45 }); this.noise(t, 0.12, { f: 900, vol: 0.6 }); for (let i = 0; i < 3 + k; i++) this.tone(1300 + Math.random() * 2200, t + 0.02 + Math.random() * 0.14, 0.12, { vol: 0.1 }); if (k > 1) seq(['C6', 'E6', 'G6', 'C7'].slice(0, k), 0.06, 0.22, { vol: 0.2 }); break;
      case 'obstacle': this.tone(240, t, 0.2, { type: 'sine', to: 90, vol: 0.7 }); this.tone(410, t, 0.1, { to: 200, vol: 0.2 }); break;
      case 'warp': this.tone(300, t, 0.28, { type: 'sine', to: 1500, vol: 0.4 }); this.tone(1500, t + 0.05, 0.28, { type: 'sine', to: 420, vol: 0.2 }); break;
      case 'post': this.tone(1180, t, 0.5, { vol: 0.28 }); this.tone(1870, t, 0.32, { type: 'sine', vol: 0.16 }); break;
      case 'net': this.noise(t, 0.2, { f: 1700, vol: 0.18, q: 0.5 }); break;
      case 'button': this.tone(660, t, 0.06, { vol: 0.2 }); this.tone(990, t + 0.045, 0.08, { vol: 0.2 }); break;
      case 'stage': seq(['G4', 'C5', 'G5'], 0.09, 0.22, { type: 'square', vol: 0.12 }); break;
      case 'stageClear': seq(['C5', 'E5', 'G5', 'C6'], 0.1, 0.35, { type: 'square', vol: 0.14 }); seq(['E4', 'G4', 'C5', 'E5'], 0.1, 0.4, { vol: 0.2 }); break;
      case 'gameClear': seq(['C5', 'C5', 'C5', 'E5', 'G5', 'E5', 'G5', 'C6'], 0.13, 0.42, { type: 'square', vol: 0.14 }); seq(['E4', 'E4', 'E4', 'G4', 'C5', 'G4', 'C5', 'E5'], 0.13, 0.5, { vol: 0.22 }); this.noise(t + 0.3, 1.8, { f: 1100, vol: 0.14, q: 0.3 }); break;
      case 'gameOver': seq(['G4', 'F4', 'D#4', 'C4'], 0.2, 0.42, { vol: 0.3 }); break;
    }
  }
  music(name) {
    this.want = name; if (!this.ctx || this.playing === name) return;
    clearInterval(this.timer); this.playing = name; if (!name) return;
    const T = TUNES[name], lead = T.lead.map((b) => b.split(' ')), step = 30 / T.bpm; let i = 0, at = this.ctx.currentTime + 0.08;
    this.timer = setInterval(() => {
      if (this.ctx.state !== 'running') return;
      if (at < this.ctx.currentTime) at = this.ctx.currentTime + 0.05;
      while (at < this.ctx.currentTime + 0.25) {
        const bar = Math.floor(i / 8) % lead.length, k = i % 8, n = lead[bar][k], d = T.drum[k], bus = this.bgm;
        if (this.s.bgmOn) {
          if (n !== '-') { this.tone(hz(n), at, step * 1.7, { type: 'square', vol: 0.13, bus }); this.tone(hz(n) * 1.004, at, step * 1.5, { vol: 0.16, bus }); }
          const root = hz(T.bass[bar]); if (k % 2 === 0) this.tone(root * (k === 6 ? 1.5 : 1), at, step * 1.5, { vol: 0.5, bus });
          if (k % 4 === 2) for (const r of [4, 5, 6]) this.tone(root * r, at, step, { type: 'sine', vol: 0.07, bus });
          if (d === 'k') this.tone(120, at, 0.14, { type: 'sine', to: 42, vol: 0.7, bus }); if (d === 's') this.noise(at, 0.13, { f: 1900, vol: 0.32, bus }); if (d === 'h') this.noise(at, 0.04, { f: 7500, type: 'highpass', vol: 0.13, bus });
        }
        at += step; i++;
      }
    }, 80);
  }
  suspend() { this.ctx?.suspend?.().catch(() => {}); }
  resume() { this.ctx?.resume?.().catch(() => {}); }
}
