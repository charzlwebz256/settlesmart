import { useState } from 'react';
import { WifiOff, X } from 'lucide-react';
import { useLanguage } from '@/lib/i18n/LanguageProvider';
import { formatSavedAt } from '@/lib/offlineCache';
import { cn } from '@/lib/utils';

// Shown when the page is reading a saved copy instead of a fresh one.
export default function SavedCopyBanner({ savedAt, className }) {
  const { t, lang } = useLanguage();
  const [dismissed, setDismissed] = useState(false);

  if (!savedAt || dismissed) return null;

  return (
    <div
      role="status"
      className={cn(
        'mb-4 flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2.5 text-amber-950 dark:border-amber-300/70 dark:bg-amber-100 dark:text-amber-950',
        className
      )}
    >
      <WifiOff aria-hidden="true" className="mt-0.5 h-4 w-4 flex-shrink-0" />
      <p className="min-w-0 flex-1 text-[11px] font-medium leading-relaxed">
        {t('offline.savedOn', { date: formatSavedAt(savedAt, lang) })}
      </p>
      <button
        type="button"
        onClick={() => setDismissed(true)}
        aria-label={t('offline.dismiss')}
        className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg text-amber-950 transition-colors hover:bg-amber-200/60"
      >
        <X aria-hidden="true" className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}