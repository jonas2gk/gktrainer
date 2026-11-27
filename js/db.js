'use strict';

/* ================= IndexedDB ================= */
const DB = {
  conn: null,
  open() {
    return new Promise((resolve, reject) => {
      if (!window.indexedDB) return reject(new Error('IndexedDB indisponível'));
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains('workouts')) {
          const s = db.createObjectStore('workouts', { keyPath: 'id' });
          s.createIndex('date', 'date');
          s.createIndex('type', 'type');
        }
        if (!db.objectStoreNames.contains('daily')) db.createObjectStore('daily', { keyPath: 'date' });
        if (!db.objectStoreNames.contains('settings')) db.createObjectStore('settings', { keyPath: 'key' });
        // Cria o que faltar: Jogos & Scout, Saúde e Nutrição (versão 4 devolve matches e takers)
        DATA_STORES.forEach((name) => {
          if (!db.objectStoreNames.contains(name)) db.createObjectStore(name, { keyPath: keyOf(name) });
        });
      };
      req.onsuccess = () => {
        this.conn = req.result;
        this.conn.onversionchange = () => { this.conn.close(); location.reload(); };
        resolve();
      };
      req.onerror = () => reject(req.error);
      req.onblocked = () => toast('Feche outras abas do app para atualizar o banco.');
    });
  },
  /* Executa operações em uma transação e resolve somente após o commit */
  tx(stores, mode, fn) {
    if (!this.conn) return Promise.resolve(); // modo memória
    return new Promise((resolve, reject) => {
      const t = this.conn.transaction(stores, mode);
      let out;
      t.oncomplete = () => resolve(out && 'result' in out ? out.result : undefined);
      t.onerror = () => reject(t.error);
      t.onabort = () => reject(t.error || new Error('Transação cancelada'));
      try { out = fn(t); } catch (err) { t.abort(); reject(err); }
    });
  },
  async getAll(store) { return (await this.tx([store], 'readonly', (t) => t.objectStore(store).getAll())) || []; },
  put(store, value) { return this.tx([store], 'readwrite', (t) => { t.objectStore(store).put(value); }); },
  delete(store, key) { return this.tx([store], 'readwrite', (t) => { t.objectStore(store).delete(key); }); },
  restore(data, replace) {
    return this.tx(STORES, 'readwrite', (t) => {
      STORES.forEach((name) => {
        if (!data[name]) return; // backup antigo não apaga o que não conhece
        const store = t.objectStore(name);
        if (replace) store.clear();
        data[name].forEach((record) => store.put(record));
      });
    });
  }
};
