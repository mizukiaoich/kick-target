// 結果をまず端末に保存し、受理されるまで送り直す。記録IDがあるので二重登録にはならない。
export class OfflineQueue {
  constructor(store, player, { onChange, onDeviceInactive }) {
    this.store = store; this.player = player; this.onChange = onChange; this.onDeviceInactive = onDeviceInactive; this.busy = null;
    addEventListener('online', () => this.flush());
    document.addEventListener('visibilitychange', () => { if (!document.hidden) this.flush(); });
    setInterval(() => { if (this.waiting && !document.hidden) this.flush(); }, 60000);
  }
  async add(record) { await this.store.set('queue', record.recordId, record); this.waiting = true; return this.flush(); }
  async count() { return (await this.store.all('queue')).length; }
  async flush() {
    if (this.busy) { await this.busy; }
    return (this.busy = this.run().finally(() => { this.busy = null; }));
  }
  async run() {
    if (!this.player.api.enabled) return;
    const list = (await this.store.all('queue')).sort((a, b) => a.createdAt - b.createdAt);
    this.waiting = list.length > 0;
    for (const { createdAt, ...rec } of list) {
      try {
        await this.player.ensureRegistered();
        const r = await this.player.api.submit(rec);
        await this.store.del('queue', rec.recordId);
        this.onChange?.(rec.recordId, { state: 'accepted', ...r });
      } catch (e) {
        if (e.code === 'device_inactive') { // 別の端末へ引き継ぎ済み。元のIDの記録は送れない
          for (const q of list) await this.store.del('queue', q.recordId);
          this.waiting = false; await this.player.forget(); this.onDeviceInactive?.(); return;
        }
        if (e.status >= 400 && e.status < 500 && ![401, 408, 429].includes(e.status) && e.code !== 'bad_nickname') {
          await this.store.del('queue', rec.recordId); this.onChange?.(rec.recordId, { state: 'rejected', message: e.message }); continue;
        }
        if (e.status === 401) await this.player.forget();
        this.onChange?.(rec.recordId, { state: 'waiting', message: e.message }); return;
      }
    }
    this.waiting = false;
  }
}
