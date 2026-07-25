import { openDB } from 'idb';

const DB_NAME = 'localconnect_offline';
const STORE = 'queue';

async function db() {
  return openDB(DB_NAME, 1, {
    upgrade(upgradeDb) {
      if (!upgradeDb.objectStoreNames.contains(STORE)) {
        const s = upgradeDb.createObjectStore(STORE, { keyPath: 'id', autoIncrement: true });
        s.createIndex('created_at', 'created_at');
      }
    }
  });
}

export async function enqueue(action) {
  const d = await db();
  const item = { ...action, created_at: Date.now() };
  await d.add(STORE, item);
  return item;
}

export async function listQueue() {
  const d = await db();
  return await d.getAll(STORE);
}

export async function removeFromQueue(id) {
  const d = await db();
  await d.delete(STORE, id);
}

// Attempt to flush queued actions. Each action is { method, url, headers?, body? }
export async function flushQueue({ token } = {}) {
  if (!navigator.onLine) return { ok: false, flushed: 0 };
  const items = await listQueue();
  let flushed = 0;
  for (const it of items) {
    try {
      const headers = { ...(it.headers || {}) };
      if (token && !headers['x-auth-token']) headers['x-auth-token'] = token;
      if (it.body && !headers['Content-Type']) headers['Content-Type'] = 'application/json';
      const res = await fetch(it.url, {
        method: it.method || 'POST',
        headers,
        body: it.body ? JSON.stringify(it.body) : undefined
      });
      if (res.ok) {
        await removeFromQueue(it.id);
        flushed += 1;
      }
    } catch {
      // Stop on first failure to avoid hammering
      break;
    }
  }
  return { ok: true, flushed };
}

