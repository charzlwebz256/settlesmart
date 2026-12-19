import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, X } from 'lucide-react';
import { useLanguage } from '@/lib/i18n/LanguageProvider';

const KEY = 'settlesmart.termsDeclined';

// Shown on the home page after someone declines the terms at registration, so
// the choice is explained rather than leaving a silent redirect.
export default function TermsDeclinedBanner() {
  const { t } = useLanguage();
  const [shown, setShown] = useState(() => {
    try {
      return localStorage.getItem(KEY) === '1';
    } catch (_error) {
      return false;
    }
  });

  if (!shown) return null;

  const dismiss = () => {
    try {
      localStorage.removeItem(KEY);
    } catch (_error) {
      // It simply hides for this visit.
    }
    setShown(false);
  };

  return (
    <div className="mx-auto mt-3 flex max-w-3xl items-start gap-3 rounded-2xl border border-primary/25 bg-primary/5 px-4 py-3">
      <ShieldCheck className="mt-0.5 h-4 w-4 flex-shrink-0 text-primary" />
      <p className="min-w-0 flex-1 text-xs leading-relaxed text-muted-foreground">
        {t('consent.declineTerms')}{' '}
        <Link to="/register" className="font-semibold text-primary hover:underline">
          {t('auth.registerTitle')}
        </Link>
      </p>
      <button
        type="button"
        onClick={dismiss}
        aria-label={t('consent.dismiss')}
        className="inline-flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}