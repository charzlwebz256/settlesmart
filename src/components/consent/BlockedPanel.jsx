import { AlertTriangle, Info } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { useLanguage } from '@/lib/i18n/LanguageProvider';
import { cn } from '@/lib/utils';

// Shown the moment a consent is declined: the action is blocked, nothing was
// kept, and the two ways out are inside the panel itself. Dark amber text on a
// light amber surface keeps it above 4.5:1 in both themes, and role="alert"
// means a screen reader announces the decline.
export default function BlockedPanel({ message, onChangeMind, onBack, optional = false, className }) {
  const { t } = useLanguage();
  const navigate = useNavigate();
  const Icon = optional ? Info : AlertTriangle;

  return (
    <div
      role="alert"
      className={cn(
        'rounded-2xl border-2 p-5 text-amber-950',
        optional
          ? 'border-amber-300 bg-amber-50 dark:border-amber-300/80 dark:bg-amber-100'
          : 'border-amber-400 bg-amber-100 dark:border-amber-300 dark:bg-amber-100',
        className
      )}
    >
      <div className="flex items-start gap-3">
        <span
          aria-hidden="true"
          className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl bg-amber-200"
        >
          <Icon className="h-5 w-5 text-amber-900" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-heading text-sm font-bold text-amber-950">
            {optional ? t('consent.optionalTitle') : t('consent.blockedTitle')}
          </p>
          <p className="mt-1 text-sm leading-relaxed text-amber-950/90">
            {message || (optional ? t('consent.optionalDecline') : t('consent.blockedBody'))}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {onChangeMind && (
              <Button
                size="sm"
                variant="outline"
                onClick={onChangeMind}
                className="rounded-xl border-amber-600 bg-white text-amber-950 hover:bg-amber-50 dark:border-amber-500 dark:bg-white dark:text-amber-950 dark:hover:bg-amber-50"
              >
                {t('consent.changeMind')}
              </Button>
            )}
            {!optional && (
              <Button
                size="sm"
                variant="ghost"
                onClick={onBack || (() => navigate('/'))}
                className="rounded-xl text-amber-950 hover:bg-amber-200/70 dark:text-amber-950 dark:hover:bg-amber-200/70"
              >
                {t('consent.goBack')}
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}