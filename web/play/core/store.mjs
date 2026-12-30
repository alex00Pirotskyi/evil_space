// Only this game's database. Opening or resetting a run never touches site data.
const empty = () => ({ revision: 0, state: null });

function openDatabase(name) {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(name, 1);
    request.onupgradeneeded = () => request.result.createObjectStore('saves');
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => db.close();
      resolve(db);
    };
  });
}

// A retry of the latest committed action can safely repaint that same snapshot.
// Any older action must reload, even if its original receipt still exists.
function advance(current, receipt, revision, state) {
  if (
    receipt === revision &&
    current.revision === revision + 1 &&
    JSON.stringify(current.state) === JSON.stringify(state)
  )
    return current;
  if (current.revision !== revision || receipt !== undefined) {
    throw Object.assign(new Error('Save changed. Reload before continuing.'), { code: 'STALE' });
  }
  return { revision: revision + 1, state };
}

function transact(db, action) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction('saves', action ? 'readwrite' : 'readonly');
    const saves = tx.objectStore('saves');
    const read = saves.get('current');
    // Automatic snapshots need only a revision check. Keep permanent receipt
    // IDs for the original chapter's individually replayable commands.
    const key = action && !action.snapshot && ['receipt', action.id];
    const last = key && saves.get(key);
    let result, failure;

    // Requests complete in order. Queue writes in the final read's callback
    // while the transaction is active, including in mobile Safari.
    (last || read).onsuccess = () => {
      try {
        const current = read.result ?? empty();
        result = action ? advance(current, last?.result, action.revision, action.state) : current;
        if (result !== current) {
          saves.put(current, 'previous');
          saves.put(result, 'current');
          if (key) saves.add(action.revision, key);
        }
      } catch (error) {
        failure = error;
        tx.abort();
      }
    };
    tx.onabort = () => reject(failure || tx.error);
    tx.oncomplete = () => resolve(result);
  });
}

export async function openStore(name = 'evil-space-tycoon', { snapshot = false } = {}) {
  let db;
  try {
    db = await openDatabase(name);
  } catch {
    // Storage may be disabled by the browser. Never redirect a failed write
    // to memory after a persistent session has started.
  }

  let memory = empty();
  const receipts = new Map();
  return {
    persistent: Boolean(db),
    async load() {
      return db ? transact(db) : structuredClone(memory);
    },
    async commit(revision, state, id) {
      if (
        !Number.isSafeInteger(revision) ||
        revision < 0 ||
        !state ||
        typeof state !== 'object' ||
        typeof id !== 'string' ||
        !id
      ) {
        throw new TypeError('Expected a revision, game state and unique command ID');
      }
      const copy = structuredClone(state);
      if (db) return transact(db, { revision, state: copy, id, snapshot });
      memory = advance(memory, receipts.get(id), revision, copy);
      receipts.set(id, revision);
      return structuredClone(memory);
    },
  };
}
