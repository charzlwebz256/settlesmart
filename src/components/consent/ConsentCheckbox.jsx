import { Link } from 'react-router-dom';
import { useLanguage } from '@/lib/i18n/LanguageProvider';
import { cn } from '@/lib/utils';

// An agreement box that always starts unticked, with the terms and the privacy
// policy one tap away.
export default function ConsentCheckbox({ id, checked, onChange, label, disabled, className }) {
  const { t } = useLanguage();
  return (
    <div className={cn('rounded-xl border border-border/60 bg-card p-3', disabled && 'opacity-60', className)}>
      <label htmlFor={id} className="flex cursor-pointer items-start gap-2.5">
        <input
          id={id}
          type="checkbox"
          checked={!!checked}
          disabled={disabled}
          onChange={(event) => onChange?.(event.target.checked)}
          className="mt-0.5 h-4 w-4 flex-shrink-0 rounded border-border accent-primary"
        />
        <span className="text-xs font-medium leading-relaxed text-foreground">
          {label || t('consent.agreeTerms')}
        </span>
      </label>
      <p className="mt-1 pl-6 text-[11px] text-muted-foreground">
        <Link to="/terms" className="underline underline-offset-2 hover:text-primary">{t('consent.terms')}</Link>
        <span className="px-1">·</span>
        <Link to="/privacy" className="underline underline-offset-2 hover:text-primary">{t('consent.privacy')}</Link>
      </p>
    </div>
  );
}