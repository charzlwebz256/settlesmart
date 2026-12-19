import { useState } from 'react';
import { cn } from '@/lib/utils';

const LANGUAGES = [
  { code: 'en', label: 'English', flag: '🇬🇧' },
  { code: 'fr', label: 'Français', flag: '🇫🇷' },
  { code: 'ar', label: 'العربية', flag: '🇸🇦' },
  { code: 'zh-CN', label: '中文', flag: '🇨🇳' },
  { code: 'es', label: 'Español', flag: '🇪🇸' },
  { code: 'hi', label: 'हिंदी', flag: '🇮🇳' },
  { code: 'tl', label: 'Filipino', flag: '🇵🇭' },
  { code: 'ur', label: 'اردو', flag: '🇵🇰' },
  { code: 'fa', label: 'فارسی', flag: '🇮🇷' },
  { code: 'so', label: 'Soomaali', flag: '🇸🇴' },
  { code: 'uk', label: 'Українська', flag: '🇺🇦' },
  { code: 'pt', label: 'Português', flag: '🇧🇷' },
];

export default function LanguageTranslator() {
  const [open, setOpen] = useState(false);
  const [current, setCurrent] = useState('en');

  // The page is handed to Google's site translator in a new tab. Google's
  // in-page translator rewrites the app's own markup behind React's back, which
  // is what made the page crash on the next update, so it is never loaded here.
  const handleSelect = (code) => {
    setCurrent(code);
    setOpen(false);
    if (code === 'en') return;
    const url = `https://translate.google.com/translate?sl=en&tl=${encodeURIComponent(code)}&u=${encodeURIComponent(window.location.href)}`;
    window.open(url, '_blank', 'noopener');
  };

  const currentLang = LANGUAGES.find(l => l.code === current);

  return (
    <div className="relative">
      <button
        onClick={() => setOpen(!open)}
        aria-label="Translate this page"
        aria-expanded={open}
        className="flex min-w-[44px] min-h-[44px] items-center justify-center gap-1.5 rounded-lg px-2.5 hover:bg-muted transition-colors text-sm font-medium text-muted-foreground hover:text-foreground"
        title="Translate this page"
      >
        <span className="hidden sm:inline">{currentLang?.flag} {currentLang?.label}</span>
        <span className="sm:hidden">{currentLang?.flag}</span>
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="absolute right-0 top-full mt-2 z-50 bg-card border border-border rounded-xl shadow-xl p-2 w-52">
            <p className="text-[10px] font-semibold text-muted-foreground px-2 pb-1.5 border-b border-border mb-1">Translate this page</p>
            <div className="space-y-0.5 max-h-64 overflow-y-auto">
              {LANGUAGES.map(lang => (
                <button
                  key={lang.code}
                  onClick={() => handleSelect(lang.code)}
                  className={cn(
                    "w-full flex items-center gap-2.5 px-2 py-1.5 rounded-lg text-sm transition-colors",
                    current === lang.code
                      ? "bg-primary/10 text-primary font-semibold"
                      : "hover:bg-muted text-foreground"
                  )}
                >
                  <span>{lang.flag}</span>
                  <span>{lang.label}</span>
                </button>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}