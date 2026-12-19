import { useState } from 'react';
import { Link } from 'react-router-dom';
import { X } from 'lucide-react';
import { useLanguage } from '@/lib/i18n/LanguageProvider';

const KEY = 'settlesmart.analyticsNoticeDismissed';

// A line in the footer, never a wall: the app only counts its own visits.
export default function AnalyticsNotice() {
  const { t } = useLanguage();
  const [hidden, setHidden] = useState(() => {
    try {
      return localStorage.getItem(KEY) === '1';
    } catch (_error) {
      return false;
    }
  });

  if (hidden) return null;

  const dismiss = () => {
    try {
      localStorage.setItem(KEY, '1');
    } catch (_error) {
      // Private mode: it hides for this visit.
    }
    setHidden(true);
  };

  return (
    <p className="flex flex-wrap items-center justify-center gap-x-1.5 gap-y-1 text-[10px] leading-relaxed text-muted-foreground">
      <span>{t('consent.analyticsNotice')}</span>
      <Link to="/privacy" className="underline underline-offset-2 hover:text-primary">{t('consent.privacy')}</Link>
      <button
        type="button"
        onClick={dismiss}
        aria-label={t('consent.dismiss')}
        title={t('consent.dismiss')}
        className="inline-flex h-6 w-6 items-center justify-center rounded-full transition-colors hover:bg-muted"
      >
        <X className="h-3 w-3" />
      </button>
    </p>
  );
}