// A journey that is still running, kept for the tab it runs in: a reload or a
// trip to another page picks it up again instead of losing it.
const KEY = 'settlesmart.runningJourney';

export function saveRunningJourney(data) {
  try {
    window.sessionStorage.setItem(KEY, JSON.stringify(data));
  } catch (_error) {
    // Private modes can refuse storage: the journey still runs, it just will not
    // survive a reload.
  }
}

export function loadRunningJourney() {
  try {
    const raw = window.sessionStorage.getItem(KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (_error) {
    return null;
  }
}

export function clearRunningJourney() {
  try {
    window.sessionStorage.removeItem(KEY);
  } catch (_error) {
    // Nothing to clear.
  }
}