// IndexedDB の薄い包み。使えない環境ではメモリに置き、その旨を一度だけ知らせる。
const NAME = 'kick-target', STORES = ['kv', 'queue'];
export class LocalStorage {
  constructor(onProblem) { this.onProblem = onProblem; this.mem = { kv: new Map(), queue: new Map() }; this.db = null; this.warned = false; }
  open() {
    return new Promise((done) => {
      const fail = () => { this.warn(); done(this); };
      try {
        const q = indexedDB.open(NAME, 1);
        q.onupgradeneeded = () => STORES.forEach((s) => q.result.createObjectStore(s));
        q.onsuccess = () => { this.db = q.result; this.db.onversionchange = () => this.db.close(); done(this); };
        q.onerror = fail; q.onblocked = fail;
      } catch { fail(); }
    });
  }
  warn() { if (!this.warned) { this.warned = true; this.onProblem?.('この端末にデータを保存できませんでした。ゲームは遊べますが、閉じると設定や送信待ちの記録が消えます。'); } }
  run(store, mode, fn) {
    if (!this.db) return Promise.reject(new Error('no db'));
    return new Promise((ok, ng) => { const tx = this.db.transaction(store, mode), r = fn(tx.objectStore(store)); tx.oncomplete = () => ok(r?.result); tx.onerror = tx.onabort = () => ng(tx.error); });
  }
  async get(store, key) { if (this.mem[store].has(key)) return this.mem[store].get(key); try { return await this.run(store, 'readonly', (s) => s.get(key)); } catch { return undefined; } }
  async set(store, key, value) { try { await this.run(store, 'readwrite', (s) => s.put(value, key)); this.mem[store].delete(key); } catch { this.mem[store].set(key, value); this.warn(); } }
  async del(store, key) { this.mem[store].delete(key); try { await this.run(store, 'readwrite', (s) => s.delete(key)); } catch { /* メモリ側は削除済み */ } }
  async all(store) { let a = []; try { a = await this.run(store, 'readonly', (s) => s.getAll()); } catch { /* メモリ分だけ返す */ } return [...a, ...this.mem[store].values()]; }
}
