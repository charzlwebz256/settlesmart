import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { translate } from '@/lib/i18n/dictionary';
import { DEFAULT_LANGUAGE, LANGUAGES, dirFor, languageByCode, speechCodeFor } from '@/lib/i18n/languages';

// The chosen language is kept in local storage so it survives a reload, and on
// the person's profile so it follows them to another device.
const STORAGE_KEY = 'settlesmart.language';

const LanguageContext = createContext(null);

function readStored() {
  try {
    return languageByCode(localStorage.getItem(STORAGE_KEY))?.code || null;
  } catch (_e) {
    return null;
  }
}

export function LanguageProvider({ children }) {
  const [lang, setLang] = useState(() => readStored() || DEFAULT_LANGUAGE);
  const chosenRef = useRef(Boolean(readStored()));

  // First visit on this device: the language saved on the profile wins.
  useEffect(() => {
    if (chosenRef.current) return undefined;
    let active = true;
    (async () => {
      try {
        const me = await base44.auth.me();
        if (!active || !me) return;
        const page = await base44.entities.UserProfile.filter(
          { created_by_id: me.id },
          { sort: '-updated_date', limit: 1 }
        );
        const saved = languageByCode(page?.items?.[0]?.language_preference);
        if (saved && !readStored()) setLang(saved.code);
      } catch (_e) {
        // Signed out, or no profile yet: English stays.
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  // The whole document follows the language, including right-to-left Arabic.
  useEffect(() => {
    const entry = languageByCode(lang) || languageByCode(DEFAULT_LANGUAGE);
    document.documentElement.lang = entry.code;
    document.documentElement.dir = entry.dir;
  }, [lang]);

  const setLanguage = useCallback(async (code) => {
    const entry = languageByCode(code);
    if (!entry) return;
    chosenRef.current = true;
    setLang(entry.code);
    try {
      localStorage.setItem(STORAGE_KEY, entry.code);
    } catch (_e) {
      // Private mode: the choice simply lasts for this visit.
    }
    try {
      const me = await base44.auth.me();
      if (!me) return;
      const page = await base44.entities.UserProfile.filter(
        { created_by_id: me.id },
        { sort: '-updated_date', limit: 1 }
      );
      const profile = page?.items?.[0];
      if (profile && profile.language_preference !== entry.code) {
        await base44.entities.UserProfile.update(profile.id, { language_preference: entry.code });
      }
    } catch (_e) {
      // The local choice still stands.
    }
  }, []);

  const t = useCallback((key, vars) => translate(lang, key, vars), [lang]);

  const value = useMemo(
    () => ({
      lang,
      language: languageByCode(lang) || LANGUAGES[0],
      setLanguage,
      t,
      dir: dirFor(lang),
      speechLang: speechCodeFor(lang),
      isEnglish: lang === 'en',
    }),
    [lang, setLanguage, t]
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) throw new Error('useLanguage must be used inside LanguageProvider');
  return context;
}