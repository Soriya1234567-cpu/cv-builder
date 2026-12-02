import type { ResumeDocument, ResumeThemeConfig } from '@cv-builder/resume-schema';

const DB_NAME = 'cv-builder-recovery';
const DB_VERSION = 1;
const STORE_NAME = 'snapshots';
const LOCAL_PREFIX = 'cvb_recovery_v2_';

export interface RecoverySnapshot {
  key: string;
  resumeId: string | null;
  title: string;
  templateId?: string | null;
  templateSlug?: string | null;
  document: ResumeDocument;
  themeConfig: ResumeThemeConfig;
  updatedAt: string;
  pendingSync: boolean;
}

function openRecoveryDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const request = window.indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'key' });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

/** Builds a stable recovery storage key for either a saved resume or guest workspace. */
export function getRecoveryKey(resumeId: string | null): string {
  return resumeId ? `resume:${resumeId}` : 'guest';
}

/** Saves an immediate browser snapshot to both IndexedDB and localStorage for crash recovery. */
export async function writeRecoverySnapshot(snapshot: RecoverySnapshot): Promise<void> {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(`${LOCAL_PREFIX}${snapshot.key}`, JSON.stringify(snapshot));
  } catch {
    // Ignore storage quota errors on fallback mirror; IndexedDB still handles large payloads.
  }

  const db = await openRecoveryDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(snapshot);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}

/** Loads the freshest local recovery snapshot from IndexedDB or localStorage. */
export async function readRecoverySnapshot(key: string): Promise<RecoverySnapshot | null> {
  if (typeof window === 'undefined') return null;

  let localFallback: RecoverySnapshot | null = null;
  try {
    const raw = window.localStorage.getItem(`${LOCAL_PREFIX}${key}`);
    if (raw) {
      localFallback = JSON.parse(raw) as RecoverySnapshot;
    }
  } catch {
    localFallback = null;
  }

  const db = await openRecoveryDb();
  if (!db) return localFallback;

  const idbRecord = await new Promise<RecoverySnapshot | null>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(key);
      req.onsuccess = () => {
        db.close();
        resolve((req.result as RecoverySnapshot | undefined) ?? null);
      };
      req.onerror = () => {
        db.close();
        resolve(null);
      };
    } catch {
      db.close();
      resolve(null);
    }
  });

  if (!idbRecord) return localFallback;
  if (!localFallback) return idbRecord;
  return idbRecord.updatedAt >= localFallback.updatedAt ? idbRecord : localFallback;
}
