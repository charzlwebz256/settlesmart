import { Check, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useLanguage } from '@/lib/i18n/LanguageProvider';
import { cn } from '@/lib/utils';

// The pair every consent asks with: Accept and Decline, the same size and the
// same weight, both real buttons so the keyboard reaches them.
export default function ConsentChoice({ onAccept, onDecline, acceptLabel, declineLabel, className, busy = false, size = 'sm' }) {
  const { t } = useLanguage();
  return (
    <div className={cn('flex flex-wrap gap-2', className)} role="group">
      <Button type="button" size={size} onClick={onAccept} disabled={busy} className="gap-1.5 rounded-xl">
        <Check className="h-3.5 w-3.5" />
        {acceptLabel || t('consent.accept')}
      </Button>
      <Button
        type="button"
        size={size}
        variant="outline"
        onClick={onDecline}
        disabled={busy}
        className="gap-1.5 rounded-xl"
      >
        <X className="h-3.5 w-3.5" />
        {declineLabel || t('consent.decline')}
      </Button>
    </div>
  );
}