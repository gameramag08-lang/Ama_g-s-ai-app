import type {AINote, Assessment, Classroom, Learner, OfflineQueueItem} from '../types/ama';

const DB_VERSION = 1;
const STORE_SNAPSHOT = 'workspace_snapshot';
const STORE_QUEUE = 'sync_queue';

function getDbName(uid: string): string {
  const safeUid = uid.replace(/[^a-zA-Z0-9_-]/g, '');
  return `amag_private_workspace_${safeUid}`;
}

function openUserDb(uid: string): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(getDbName(uid), DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_SNAPSHOT)) {
        db.createObjectStore(STORE_SNAPSHOT);
      }
      if (!db.objectStoreNames.contains(STORE_QUEUE)) {
        db.createObjectStore(STORE_QUEUE, {keyPath: 'id'});
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export interface WorkspaceSnapshot {
  classes: Classroom[];
  learners: Learner[];
  assessments: Assessment[];
  aiNotes: AINote[];
  savedAtIso: string;
}

export async function saveWorkspaceSnapshot(uid: string, snapshot: WorkspaceSnapshot): Promise<void> {
  if (typeof indexedDB === 'undefined' || !uid) return;
  const db = await openUserDb(uid);
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_SNAPSHOT, 'readwrite');
    tx.objectStore(STORE_SNAPSHOT).put(snapshot, 'latest');
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

export async function loadWorkspaceSnapshot(uid: string): Promise<WorkspaceSnapshot | null> {
  if (typeof indexedDB === 'undefined' || !uid) return null;
  const db = await openUserDb(uid);
  const result = await new Promise<WorkspaceSnapshot | null>((resolve, reject) => {
    const tx = db.transaction(STORE_SNAPSHOT, 'readonly');
    const req = tx.objectStore(STORE_SNAPSHOT).get('latest');
    req.onsuccess = () => resolve((req.result as WorkspaceSnapshot) || null);
    req.onerror = () => reject(req.error);
  });
  db.close();
  return result;
}

export async function enqueueOfflineMutation(uid: string, item: OfflineQueueItem): Promise<void> {
  if (typeof indexedDB === 'undefined' || !uid) return;
  const db = await openUserDb(uid);
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_QUEUE, 'readwrite');
    tx.objectStore(STORE_QUEUE).put(item);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

export async function getOfflineQueue(uid: string): Promise<OfflineQueueItem[]> {
  if (typeof indexedDB === 'undefined' || !uid) return [];
  const db = await openUserDb(uid);
  const items = await new Promise<OfflineQueueItem[]>((resolve, reject) => {
    const tx = db.transaction(STORE_QUEUE, 'readonly');
    const req = tx.objectStore(STORE_QUEUE).getAll();
    req.onsuccess = () => resolve((req.result as OfflineQueueItem[]) || []);
    req.onerror = () => reject(req.error);
  });
  db.close();
  return items.sort((a, b) => a.createdAtIso.localeCompare(b.createdAtIso));
}

export async function removeOfflineMutation(uid: string, itemId: string): Promise<void> {
  if (typeof indexedDB === 'undefined' || !uid) return;
  const db = await openUserDb(uid);
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_QUEUE, 'readwrite');
    tx.objectStore(STORE_QUEUE).delete(itemId);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

export async function clearPrivateOfflineData(uid: string): Promise<void> {
  if (typeof indexedDB === 'undefined' || !uid) return;
  await new Promise<void>((resolve) => {
    const req = indexedDB.deleteDatabase(getDbName(uid));
    req.onsuccess = () => resolve();
    req.onerror = () => resolve();
    req.onblocked = () => resolve();
  });
}
