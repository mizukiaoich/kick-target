import { ApiClient } from './ApiClient.js';
// ニックネームと端末の認証情報。サーバーに登録できるまではニックネームだけを端末に持つ。
export class PlayerService {
  constructor(store) { this.store = store; this.data = null; this.api = new ApiClient(() => this.data?.token); this.pending = null; }
  async load() { this.data = (await this.store.get('kv', 'player')) || null; }
  save() { return this.store.set('kv', 'player', this.data); }
  get nickname() { return this.data?.nickname || ''; }
  get registered() { return !!this.data?.token; }
  async setNickname(name) {
    if (this.registered) await this.api.rename(name);
    this.data = { ...(this.data || {}), nickname: name }; await this.save();
  }
  ensureRegistered() {
    if (this.registered) return Promise.resolve();
    return (this.pending ||= this.api.register(this.nickname).then(async (r) => { this.data = { nickname: r.nickname, token: r.token }; await this.save(); }).finally(() => { this.pending = null; }));
  }
  async adopt(r) { this.data = { nickname: r.nickname, token: r.token }; await this.save(); }
  async forget() { this.data = { nickname: this.nickname }; await this.save(); }
}
