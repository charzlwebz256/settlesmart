const KEY = 'settlesmart-theme';

/** The theme the person chose on this device, or null to follow the system. */
export function storedTheme() {
  try {
    const value = localStorage.getItem(KEY);
    return value === 'dark' || value === 'light' ? value : null;
  } catch (_error) {
    return null;
  }
}

export function applyTheme(theme) {
  document.documentElement.classList.toggle('dark', theme === 'dark');
}

export function saveTheme(theme) {
  try {
    localStorage.setItem(KEY, theme);
  } catch (_error) {
    // Private browsing: the switch still works for this visit.
  }
}