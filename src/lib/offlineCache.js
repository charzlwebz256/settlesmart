// What the app keeps in the browser so a page still opens when the signal
// drops: the last successful copy of a checklist or a directory, with the date
// it was saved. Nothing personal is invented here; only what the server sent.

const PREFIX = 'settlesmart.cache.v1.';
const QUEUE_KEY = `${PREFIX}checklist.queue`;

export const CACHE_KEYS = {
  checklistItems: 'checklist.items',
  checklistTemplate: 'checklist.template',
  directory: (province, city) => `directory.${province || 'all'}.${city || 'all'}`,
  directoryView: 'directory.view',
};

export function saveCache(key, data) {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify({ savedAt: new Date().toISOString(), data }));
  } catch (_e) {
    // Private mode or a full quota: the app simply runs online only.
  }
}

export function readCache(key) {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !parsed.savedAt) return null;
    return parsed;
  } catch (_e) {
    return null;
  }
}

// Signing out, or deleting an account, leaves no saved copy behind.
export function clearOfflineCache() {
  try {
    Object.keys(localStorage)
      .filter((key) => key.startsWith(PREFIX))
      .forEach((key) => localStorage.removeItem(key));
  } catch (_e) {
    // Nothing stored, nothing to clear.
  }
}

// Checklist ticks made offline wait here until the connection returns.
export function queueChecklistChange(change) {
  try {
    const queue = readChecklistQueue();
    const next = queue.filter((entry) => entry.id !== change.id);
    next.push(change);
    localStorage.setItem(QUEUE_KEY, JSON.stringify(next));
  } catch (_e) {
    // Nothing queued; the tick stays on screen until the page is reloaded.
  }
}

export function readChecklistQueue() {
  try {
    const raw = localStorage.getItem(QUEUE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((entry) => entry && entry.id && !String(entry.id).startsWith('optimistic-')) : [];
  } catch (_e) {
    return [];
  }
}

export function clearChecklistQueue() {
  try {
    localStorage.removeItem(QUEUE_KEY);
  } catch (_e) {
    // Already empty.
  }
}

export function isOffline() {
  return typeof navigator !== 'undefined' && navigator.onLine === false;
}

export function formatSavedAt(iso, lang = 'en') {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleString(lang, { dateStyle: 'medium', timeStyle: 'short' });
  } catch (_e) {
    return new Date(iso).toLocaleString('en-CA', { dateStyle: 'medium', timeStyle: 'short' });
  }
}