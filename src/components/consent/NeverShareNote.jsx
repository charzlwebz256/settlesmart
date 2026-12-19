import { ShieldAlert } from 'lucide-react';
import { useLanguage } from '@/lib/i18n/LanguageProvider';
import { cn } from '@/lib/utils';

// The one line every personal form carries: SettleSmart never asks for these.
export default function NeverShareNote({ className }) {
  const { t } = useLanguage();
  return (
    <p
      className={cn(
        'flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-[11px] font-medium leading-relaxed text-amber-950 dark:border-amber-300/70 dark:bg-amber-100 dark:text-amber-950',
        className
      )}
    >
      <ShieldAlert aria-hidden="true" className="mt-0.5 h-3.5 w-3.5 flex-shrink-0" />
      <span>{t('consent.neverShare')}</span>
    </p>
  );
}