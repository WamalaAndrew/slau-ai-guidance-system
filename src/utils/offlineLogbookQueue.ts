export interface QueuedLogbookDraft {
  localId: string;
  applicationId: number | string;
  weekNumber: number;
  tasksCompleted: string;
  skillsApplied: string;
  hoursLogged: number;
  createdAt: string;
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export const OFFLINE_LOGBOOK_STORAGE_KEY = 'slau_offline_logbooks_v1';

export function readQueuedLogbooks(storage: StorageLike | null | undefined): QueuedLogbookDraft[] {
  if (!storage) return [];
  try {
    const raw = storage.getItem(OFFLINE_LOGBOOK_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item) =>
        item &&
        typeof item.localId === 'string' &&
        typeof item.weekNumber === 'number' &&
        typeof item.tasksCompleted === 'string',
    );
  } catch {
    return [];
  }
}

export function enqueueOfflineLogbook(
  storage: StorageLike | null | undefined,
  draft: Omit<QueuedLogbookDraft, 'localId' | 'createdAt'>,
): QueuedLogbookDraft[] {
  const existing = readQueuedLogbooks(storage);
  const nextItem: QueuedLogbookDraft = {
    ...draft,
    localId: `offline-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    createdAt: new Date().toISOString(),
  };
  const updated = [...existing, nextItem];
  if (storage) {
    try {
      storage.setItem(OFFLINE_LOGBOOK_STORAGE_KEY, JSON.stringify(updated));
    } catch {
      // Ignore storage quota errors cleanly
    }
  }
  return updated;
}

export function removeQueuedLogbook(
  storage: StorageLike | null | undefined,
  localId: string,
): QueuedLogbookDraft[] {
  const existing = readQueuedLogbooks(storage);
  const updated = existing.filter((item) => item.localId !== localId);
  if (storage) {
    try {
      if (updated.length === 0) {
        storage.removeItem(OFFLINE_LOGBOOK_STORAGE_KEY);
      } else {
        storage.setItem(OFFLINE_LOGBOOK_STORAGE_KEY, JSON.stringify(updated));
      }
    } catch {
      // Ignore storage errors cleanly
    }
  }
  return updated;
}
