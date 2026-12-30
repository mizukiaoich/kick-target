import { checkNickname } from '../../shared/nickname.js';
import { sha256, randomHex, sameString, newTransferCode, normalizeCode } from './crypto.js';
import { HttpError } from './http.js';
import { clearCache } from './rankings.js';

function nick(raw) { const c = checkNickname(raw); if (!c.ok) throw new HttpError(400, 'bad_nickname', c.message); return c.name; }
async function newDevice() { const id = randomHex(16), secret = randomHex(32); return { id, token: `${id}.${secret}`, hash: await sha256(secret) }; }

export async function authenticate(req, db, now, required = true) {
  const m = /^Bearer ([0-9a-f]{32})\.([0-9a-f]{64})$/.exec(req.headers.get('authorization') || '');
  const none = () => { if (required) throw new HttpError(401, 'unauthorized', 'プレイヤー情報を確認できませんでした。'); return null; };
  if (!m) return none();
  const d = await db.prepare('SELECT d.device_id, d.player_id, d.device_token_hash, d.is_active, d.last_seen_at, p.nickname, p.active_device_id, p.settings_json FROM devices d JOIN players p USING (player_id) WHERE d.device_id = ?').bind(m[1]).first();
  if (!d || !sameString(d.device_token_hash, await sha256(m[2]))) return none();
  if (!d.is_active || d.active_device_id !== d.device_id) { if (required) throw new HttpError(403, 'device_inactive', 'このプレイヤーは別の端末へ引き継がれています。'); return null; }
  if (now - d.last_seen_at > 86400000) await db.prepare('UPDATE devices SET last_seen_at = ? WHERE device_id = ?').bind(now, d.device_id).run();
  return d;
}
export async function register(db, body, now) {
  const nickname = nick(body.nickname), playerId = randomHex(16), d = await newDevice();
  await db.batch([
    db.prepare('INSERT INTO players (player_id, nickname, active_device_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?)').bind(playerId, nickname, d.id, now, now),
    db.prepare('INSERT INTO devices (device_id, player_id, device_token_hash, is_active, created_at, last_seen_at) VALUES (?, ?, ?, 1, ?, ?)').bind(d.id, playerId, d.hash, now, now),
  ]);
  return { nickname, token: d.token };
}
export async function rename(db, player, body, now, period) {
  const nickname = nick(body.nickname);
  await db.batch([
    db.prepare('UPDATE players SET nickname = ?, updated_at = ? WHERE player_id = ?').bind(nickname, now, player.player_id),
    db.prepare('UPDATE weekly_rankings SET nickname_snapshot = ? WHERE period_id = ? AND player_id = ?').bind(nickname, period.periodId, player.player_id),
  ]);
  clearCache(); return { nickname };
}
export async function issueCode(db, player, body, now) {
  const code = newTransferCode(), s = body.settings, keep = {};
  for (const k of ['bgmOn', 'seOn', 'vibration']) if (typeof s?.[k] === 'boolean') keep[k] = s[k];
  for (const k of ['bgmVolume', 'seVolume']) if (Number.isInteger(s?.[k]) && s[k] >= 0 && s[k] <= 100) keep[k] = s[k];
  await db.batch([
    db.prepare('UPDATE transfer_codes SET revoked_at = ? WHERE player_id = ? AND used_at IS NULL AND revoked_at IS NULL').bind(now, player.player_id),
    db.prepare('INSERT INTO transfer_codes (transfer_code_hash, player_id, created_at) VALUES (?, ?, ?)').bind(await sha256(normalizeCode(code)), player.player_id, now),
    db.prepare('UPDATE players SET settings_json = ? WHERE player_id = ?').bind(JSON.stringify(keep), player.player_id),
  ]);
  return { code };
}
// 使用済みの印・旧端末の停止・新端末の登録を1つのトランザクションで行う。
// 同時に2台で入力されても、印を付けられた1台だけが所有者になる。
export async function redeemCode(db, body, now) {
  const bad = () => new HttpError(400, 'bad_code', 'コードが正しくないか、すでに使われています。'), code = normalizeCode(body.code);
  if (code.length !== 20) throw bad();
  const hash = await sha256(code), d = await newDevice(), owner = '(SELECT player_id FROM transfer_codes WHERE transfer_code_hash = ?1 AND used_by_device_id = ?2)';
  const r = await db.batch([
    db.prepare('UPDATE transfer_codes SET used_at = ?3, used_by_device_id = ?2 WHERE transfer_code_hash = ?1 AND used_at IS NULL AND revoked_at IS NULL').bind(hash, d.id, now),
    db.prepare(`UPDATE devices SET is_active = 0 WHERE player_id = ${owner} AND is_active = 1`).bind(hash, d.id),
    db.prepare('INSERT INTO devices (device_id, player_id, device_token_hash, is_active, created_at, last_seen_at) SELECT ?2, player_id, ?4, 1, ?3, ?3 FROM transfer_codes WHERE transfer_code_hash = ?1 AND used_by_device_id = ?2').bind(hash, d.id, now, d.hash),
    db.prepare(`UPDATE players SET active_device_id = ?2, updated_at = ?3 WHERE player_id = ${owner}`).bind(hash, d.id, now),
    db.prepare(`SELECT nickname, settings_json FROM players WHERE player_id = ${owner}`).bind(hash, d.id),
  ]);
  const p = r[4].results[0]; if (!p) throw bad();
  let settings = null; try { settings = JSON.parse(p.settings_json); } catch { /* 設定なしで続ける */ }
  return { nickname: p.nickname, token: d.token, settings };
}
