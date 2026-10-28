// Per-tab save handoffs survive the OAuth navigation. Binary documents stay in
// IndexedDB rather than exceeding sessionStorage's small string quota.
const idKey = 'apptron:vault:pending-id', lifetime = 30 * 60 * 1000;
export class VaultPending {
  constructor(storage, name = 'apptron-credential-vault', now = Date.now) { this.storage = storage; this.name = name; this.now = now; }
  async transaction(work) {
    const db = await new Promise((resolve, reject) => {
      const open = indexedDB.open(this.name, 1);
      open.onupgradeneeded = () => open.result.createObjectStore('pending', { keyPath: 'id' });
      open.onsuccess = () => resolve(open.result); open.onerror = () => reject(open.error);
    });
    try {
      return await new Promise((resolve, reject) => {
        const tx = db.transaction('pending', 'readwrite'), store = tx.objectStore('pending'); let result;
        tx.oncomplete = () => resolve(result); tx.onerror = tx.onabort = () => reject(tx.error || new Error('Vault document storage failed.'));
        work(store, value => { result = value; });
      });
    } finally { db.close(); }
  }
  async save(request) {
    let id = this.storage.getItem(idKey);
    if (!id) { id = crypto.randomUUID(); this.storage.setItem(idKey, id); }
    const createdAt = this.now();
    await this.transaction(store => {
      const cursor = store.openCursor(); cursor.onsuccess = () => { const item = cursor.result; if (!item) return; if (!Number.isFinite(item.value.createdAt) || createdAt - item.value.createdAt > lifetime || createdAt < item.value.createdAt) item.delete(); item.continue(); };
      store.put({ id, request, createdAt });
    });
  }
  async load() {
    const id = this.storage.getItem(idKey);
    if (!id) return null;
    return this.transaction((store, done) => { const read = store.get(id); read.onsuccess = () => {
      const entry = read.result;
      if (!entry || !Number.isFinite(entry.createdAt) || this.now() - entry.createdAt > lifetime || this.now() < entry.createdAt) { store.delete(id); done(null); }
      else done(entry.request);
    }; });
  }
  async clear() { const id = this.storage.getItem(idKey); if (id) await this.transaction(store => store.delete(id)); this.storage.removeItem(idKey); }
}
