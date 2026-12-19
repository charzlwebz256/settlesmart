import { AlertTriangle, Info } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { useLanguage } from '@/lib/i18n/LanguageProvider';
import { cn } from '@/lib/utils';

// Shown the moment a consent is declined: the action is blocked, nothing was
// kept, and the two ways out are inside the panel itself.
export default function BlockedPanel({ message, onChangeMind, onBack, optional = false, className }) {
  const { t } = useLanguage();
  const navigate = useNavigate();
  const Icon = optional ? Info : AlertTriangle;

  return (
    <div
      role="alert"
      className={cn(
        'rounded-2xl border-2 p-5',
        optional ? 'border-amber-500/40 bg-amber-500/10' : 'border-amber-500/60 bg-amber-500/15',
        className
      )}
    >
      <div className="flex items-start gap-3">
        <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl bg-amber-500/25">
          <Icon className="h-5 w-5 text-amber-700 dark:text-amber-300" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-heading text-sm font-bold text-amber-900 dark:text-amber-200">
            {optional ? t('consent.optionalTitle') : t('consent.blockedTitle')}
          </p>
          <p className="mt-1 text-sm leading-relaxed text-amber-900/90 dark:text-amber-100/90">
            {message || (optional ? t('consent.optionalDecline') : t('consent.blockedBody'))}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {onChangeMind && (
              <Button
                size="sm"
                variant="outline"
                onClick={onChangeMind}
                className="rounded-xl border-amber-600/50 bg-card text-amber-900 hover:bg-amber-500/10 dark:text-amber-200"
              >
                {t('consent.changeMind')}
              </Button>
            )}
            {!optional && (
              <Button
                size="sm"
                variant="ghost"
                onClick={onBack || (() => navigate('/'))}
                className="rounded-xl text-amber-900 hover:bg-amber-500/10 dark:text-amber-200"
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