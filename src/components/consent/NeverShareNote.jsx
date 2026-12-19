import { ShieldAlert } from 'lucide-react';
import { useLanguage } from '@/lib/i18n/LanguageProvider';
import { cn } from '@/lib/utils';

// The one line every personal form carries: SettleSmart never asks for these.
export default function NeverShareNote({ className }) {
  const { t } = useLanguage();
  return (
    <p
      className={cn(
        'flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/5 px-3 py-2 text-[11px] font-medium leading-relaxed text-amber-800 dark:text-amber-200',
        className
      )}
    >
      <ShieldAlert className="mt-0.5 h-3.5 w-3.5 flex-shrink-0" />
      <span>{t('consent.neverShare')}</span>
    </p>
  );
}