// The languages SettleSmart speaks, in the order they appear in the switcher.
// `speech` is the ISO-639-1 code handed to the studio voice (GenerateSpeech).
export const LANGUAGES = [
  { code: 'en', label: 'English', native: 'English', speech: 'en', dir: 'ltr' },
  { code: 'fr', label: 'French', native: 'Français', speech: 'fr', dir: 'ltr' },
  { code: 'ar', label: 'Arabic', native: 'العربية', speech: 'ar', dir: 'rtl' },
  { code: 'tl', label: 'Tagalog', native: 'Tagalog', speech: 'tl', dir: 'ltr' },
  { code: 'es', label: 'Spanish', native: 'Español', speech: 'es', dir: 'ltr' },
  { code: 'pa', label: 'Punjabi', native: 'ਪੰਜਾਬੀ', speech: 'pa', dir: 'ltr' },
  { code: 'zh', label: 'Mandarin', native: '中文', speech: 'zh', dir: 'ltr' },
];

export const DEFAULT_LANGUAGE = 'en';

// Any stored or profile value resolves to a supported language, or null.
export function languageByCode(code) {
  if (!code) return null;
  const value = String(code).trim().toLowerCase();
  const short = value.split(/[-_]/)[0];
  return LANGUAGES.find((l) => l.code === short) || null;
}

export function speechCodeFor(code) {
  const entry = languageByCode(code);
  return entry ? entry.speech : 'en';
}

export function dirFor(code) {
  const entry = languageByCode(code);
  return entry ? entry.dir : 'ltr';
}