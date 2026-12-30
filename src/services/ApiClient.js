export class ApiError extends Error { constructor(status, code, message) { super(message); this.status = status; this.code = code; } }
// API の場所はビルド時の環境変数 VITE_API_BASE で渡す(秘密情報ではない)
const BASE = (import.meta.env?.VITE_API_BASE || '').trim().replace(/\/+$/, '');
export class ApiClient {
  constructor(getAuth) { this.getAuth = getAuth; this.enabled = !!BASE; }
  async call(method, path, body) {
    if (!this.enabled) throw new ApiError(0, 'not_configured', 'ランキングサーバーが設定されていません。');
    const headers = {}, auth = this.getAuth(); if (auth) headers.authorization = `Bearer ${auth}`; if (body) headers['content-type'] = 'application/json';
    const ac = new AbortController(), timer = setTimeout(() => ac.abort(), 10000);
    try {
      const r = await fetch(BASE + path, { method, headers, body: body && JSON.stringify(body), signal: ac.signal, cache: 'no-store' });
      const j = await r.json().catch(() => null);
      if (!r.ok) throw new ApiError(r.status, j?.error || 'server', j?.message || 'サーバーでエラーが起きました。時間をおいて試してください。');
      if (!j) throw new ApiError(502, 'server', 'サーバーの返事を読み取れませんでした。');
      return j;
    } catch (e) { if (e instanceof ApiError) throw e; throw new ApiError(0, 'network', '通信できませんでした。電波の良い場所で試してください。'); } finally { clearTimeout(timer); }
  }
  register(nickname) { return this.call('POST', '/api/players', { nickname }); }
  me() { return this.call('GET', '/api/players/me'); }
  rename(nickname) { return this.call('PATCH', '/api/players/me', { nickname }); }
  submit(record) { return this.call('POST', '/api/records', record); }
  current() { return this.call('GET', '/api/rankings/current'); }
  period() { return this.call('GET', '/api/period'); }
  past() { return this.call('GET', '/api/rankings/past'); }
  pastDetail(id) { return this.call('GET', `/api/rankings/past/${encodeURIComponent(id)}`); }
  issueCode(settings) { return this.call('POST', '/api/transfer/issue', { settings }); }
  redeem(code) { return this.call('POST', '/api/transfer/redeem', { code }); }
}
