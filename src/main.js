import './styles/main.css';
import { gameConfig } from '../shared/gameConfig.js';
import { stages } from '../shared/stageConfig.js';
import { SceneManager } from './scene/SceneManager.js';
import { FlickInput } from './input/FlickInput.js';
import { GameManager } from './game/GameManager.js';
import { AudioManager } from './audio/AudioManager.js';
import { LocalStorage } from './services/LocalStorage.js';
import { PlayerService } from './services/PlayerService.js';
import { OfflineQueue } from './services/OfflineQueue.js';
import { sanitize } from './services/Settings.js';
import { createHaptics } from './services/haptics.js';
import { UI } from './ui/UI.js';
import { h, button } from './ui/dom.js';
import { TitleScreen } from './ui/TitleScreen.js';
import { GameScreen } from './ui/GameScreen.js';
import { PauseScreen } from './ui/PauseScreen.js';
import { ResultScreen } from './ui/ResultScreen.js';
import { SettingsScreen } from './ui/SettingsScreen.js';
import { RankingScreen, PastScreen } from './ui/RankingScreen.js';
import { HowToScreen, NicknameScreen, LegalScreen } from './ui/InfoScreens.js';

const uuid = () => crypto.randomUUID?.() ?? [...crypto.getRandomValues(new Uint8Array(16))].map((b, i) => (i === 6 ? (b & 15) | 64 : i === 8 ? (b & 63) | 128 : b).toString(16).padStart(2, '0') + ([3, 5, 7, 9].includes(i) ? '-' : '')).join('');

async function boot() {
  const root = document.getElementById('ui'), canvas = document.getElementById('view');
  let notice = null; const store = await new LocalStorage((m) => { notice = m; ui?.toast(m); }).open();
  var ui; // eslint-disable-line no-var -- 上のコールバックから参照するため
  const settings = sanitize(await store.get('kv', 'settings'));
  let best = await store.get('kv', 'best'), period = null;
  const player = new PlayerService(store); await player.load();
  const audio = new AudioManager(settings), vibrate = createHaptics(settings); ui = new UI(root, audio);
  try { await Promise.race([document.fonts.load('40px "RocknRoll One"', 'キ1'), new Promise((r) => setTimeout(r, 1500))]); } catch { /* 代替の書体で続ける */ }

  let scene;
  try { scene = new SceneManager(canvas, gameConfig); } catch (e) {
    console.error(e); root.append(h('div', { class: 'modal' }, h('div', { class: 'card small' }, h('h2', {}, '3D表示を開始できません'), h('p', {}, 'このブラウザでは WebGL が使えないようです。ブラウザを最新にするか、別のブラウザで開いてください。')))); return;
  }
  const gameScreen = new GameScreen({ pause: () => game.pause() });
  let lastRecord = null;
  const queue = new OfflineQueue(store, player, {
    onChange: (id, r) => {
      if (id !== lastRecord) return; const s = ui.screens.result;
      if (r.state === 'accepted') s.setStatus(r.improved === false ? `送信しました。今週のベストは ${r.best.destroyed}枚（${r.rank}位）` : `ランキングに登録しました。今週 ${r.rank}位`, 'ok');
      else if (r.state === 'rejected') s.setStatus(`この記録は登録できませんでした。${r.message}`, 'ng');
      else s.setStatus('記録を端末に保存しました。通信できたときに自動で送信します。');
    },
    onDeviceInactive: () => { ui.screens.result.setStatus('別の端末へ引き継ぎ済みのため、この記録は登録できません。', 'ng'); ui.toast('このプレイヤーは別の端末へ引き継がれました。この端末は次の記録から新しいプレイヤーとして参加します。'); },
  });

  const game = new GameManager({
    cfg: gameConfig, stages, scene, screen: gameScreen, audio, vibrate,
    onPause: () => { input.cancel(); scene.ball.held = false; ui.open('pause'); },
    onResult: async (core) => {
      const summary = core.summary(), score = (s) => (s ? (s.clearedAll ? 100 : 0) + s.destroyed : -1), isBest = score(summary) > score(best) && summary.destroyed > 0;
      ui.open('result', { summary, stages, isBest }); ui.screens.result.setStatus(player.api.enabled ? '記録を送信しています…' : '');
      if (isBest) { best = { destroyed: summary.destroyed, clearedAll: summary.clearedAll }; await store.set('kv', 'best', best); }
      if (!player.api.enabled) return;
      const recordId = (lastRecord = uuid());
      await queue.add({ recordId, gameVersion: gameConfig.gameVersion, rulesVersion: gameConfig.rulesVersion, destroyed: summary.destroyed, clearedAll: summary.clearedAll, shots: core.shots, createdAt: Date.now() });
    },
  });
  // タイトルではメニューに重ならない位置へ景色をずらす(プレイ中のカメラは固定)
  const frameTitle = () => {
    const c = scene.cam.camera, w = canvas.clientWidth, hgt = canvas.clientHeight, title = game.state.is('TITLE');
    if (title) c.setViewOffset(w, hgt, w > hgt ? -w * 0.17 : 0, w > hgt ? hgt * 0.02 : hgt / w < 1.95 ? -hgt * 0.09 : -hgt * 0.02, w, hgt); else c.clearViewOffset();
    if (title) scene.ball.titlePose(w <= hgt);
  };
  scene.onResize = frameTitle;
  const start = () => { ui.go('game'); game.start(); frameTitle(); };
  const toTitle = () => { game.toTitle(); frameTitle(); ui.go('title'); };

  ui.add('game', gameScreen);
  ui.add('title', new TitleScreen({ ui, player, start, best: () => best, period: () => period }));
  ui.add('pause', new PauseScreen({ ui, resume: () => { ui.back(); game.resume(); }, quit: toTitle }));
  ui.add('result', new ResultScreen({ ui, retry: start, quit: toTitle }));
  ui.add('ranking', new RankingScreen({ ui, player, onPeriod: (p) => { period = p; } }));
  ui.add('past', new PastScreen({ ui, player }));
  ui.add('howto', new HowToScreen({ ui }));
  ui.add('settings', new SettingsScreen({ ui, settings, player, quit: toTitle,
    changed: (k) => { audio.apply(); if (k.startsWith('se')) audio.play('hit'); if (k === 'vibration') vibrate('panel'); store.set('kv', 'settings', { ...settings }); },
    adopt: async (r) => { await player.adopt(r); if (r.settings) { Object.assign(settings, sanitize(r.settings)); audio.apply(); await store.set('kv', 'settings', { ...settings }); } } }));
  ui.add('legal', new LegalScreen({ ui }));
  ui.add('nickname', new NicknameScreen({ ui, save: async (name, first) => {
    if (!first) return player.setNickname(name);
    await player.setNickname(name);
    if (player.api.enabled) player.ensureRegistered().catch(async (e) => { if (e.code === 'bad_nickname') { ui.toast(e.message); ui.open('nickname', { first: true, value: '' }); } });
  } }));

  const input = new FlickInput(canvas, {
    canShoot: () => game.canShoot, getView: () => scene.cam.view, onFlick: (f) => game.flick(f), onGrab: (v) => { scene.ball.held = v; },
    onInvalid: (why) => gameScreen.setGuide(why === 'far' ? 'ボールの近くからフリックしよう' : 'もう少し長く、上へフリックしよう'),
  });

  frameTitle(); audio.music('title'); ui.go('title');
  if (!player.nickname) ui.open('nickname', { first: true, done: () => ui.screens.title.show() });
  if (notice) ui.toast(notice);

  document.addEventListener('visibilitychange', () => { if (document.hidden) { game.pause(); audio.suspend(); } else audio.resume(); });
  addEventListener('pagehide', () => game.pause());
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); game.pause(); ui.toast('3D表示が中断されました。戻らない場合は、ページを開き直してください。'); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape') { if (ui.stack.at(-1) === 'game') game.pause(); else if (ui.stack.at(-1) === 'pause') { ui.back(); game.resume(); } } });

  let last = performance.now();
  const loop = (now) => {
    requestAnimationFrame(loop); const dt = Math.min((now - last) / 1000, 0.25); last = now;
    const top = ui.stack.at(-1), covered = top && !ui.screens[top].floating && top !== 'game' && top !== 'title';
    if (covered) return; // 全面を覆う画面の裏では描かない
    if (!game.state.paused) scene.watchSpeed(dt);
    game.frame(Math.min(dt, 0.1)); scene.render();
  };
  requestAnimationFrame(loop);

  if (player.api.enabled) {
    queue.flush();
    player.api.period().then(async (d) => {
      period = d.period; if (ui.stack.at(-1) === 'title') ui.screens.title.show();
      const seen = await store.get('kv', 'seenPeriod'); await store.set('kv', 'seenPeriod', d.period);
      // 前回遊んだ週が終わっていたら、最終結果を知らせる
      if (seen && seen.periodId !== d.period.periodId && ui.stack.at(-1) === 'title') ui.open('past', { period: seen, final: true });
    }).catch(() => {});
  }
  if (import.meta.env.PROD && !import.meta.env.VITE_SINGLE && 'serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
  if (import.meta.env.DEV) window.__kt = { game, scene, ui, player, queue, store, audio };
}
boot();
