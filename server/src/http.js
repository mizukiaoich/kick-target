export class HttpError extends Error { constructor(status, code, message) { super(message); this.status = status; this.code = code; } }
export const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' } });
const MAX_BODY = 8192;
export async function readJson(req) {
  if (Number(req.headers.get('content-length') || 0) > MAX_BODY) throw new HttpError(413, 'too_large', '送信内容が大きすぎます。');
  const t = await req.text(); if (t.length > MAX_BODY) throw new HttpError(413, 'too_large', '送信内容が大きすぎます。');
  let v; try { v = JSON.parse(t); } catch { throw new HttpError(400, 'bad_json', '送信内容を読み取れませんでした。'); }
  if (!v || typeof v !== 'object' || Array.isArray(v)) throw new HttpError(400, 'bad_json', '送信内容を読み取れませんでした。');
  return v;
}
export function cors(req, env) {
  const origin = req.headers.get('origin'), ok = (env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean).includes(origin);
  return { ok: !origin || ok, headers: { vary: 'Origin', ...(ok ? { 'access-control-allow-origin': origin, 'access-control-allow-headers': 'authorization, content-type', 'access-control-allow-methods': 'GET, POST, PATCH, OPTIONS', 'access-control-max-age': '86400' } : {}) } };
}
