import { Lock } from 'lucide-react';
import { useLanguage } from '@/lib/i18n/LanguageProvider';
import { cn } from '@/lib/utils';

// One shared gate for forms: until the consent above it is accepted, every field
// inside stays disabled, so no personal detail can be typed first.
export default function ConsentGate({ accepted, children, note, className }) {
  const { t } = useLanguage();

  if (accepted) return <>{children}</>;

  return (
    <div className={className}>
      <p className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
        <Lock className="h-3.5 w-3.5 flex-shrink-0" />
        {note || t('consent.needFirst')}
      </p>
      <fieldset disabled aria-disabled="true" className="min-w-0 border-0 p-0 opacity-50">
        {children}
      </fieldset>
    </div>
  );
}