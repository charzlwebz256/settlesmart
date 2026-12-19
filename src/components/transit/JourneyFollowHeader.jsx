import { Navigation, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useLanguage } from '@/lib/i18n/LanguageProvider';

// Follow mode on the map: the next stop and how far away it is, the toggle that
// keeps the view on the stops, and the X that leaves follow mode.
export default function JourneyFollowHeader({ nextStopName, minutes, following, onToggleFollow, onClose }) {
  const { t } = useLanguage();

  return (
    <div className="absolute left-3 top-3 z-30 flex w-[calc(100%-9.5rem)] max-w-xs items-center gap-1.5 rounded-xl border border-border/60 bg-card/95 px-2.5 py-2 shadow-lg backdrop-blur">
      <div className="min-w-0 flex-1">
        <p className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">{t('journey.following')}</p>
        <p className="truncate text-[12px] font-semibold text-foreground">
          {nextStopName
            ? Number.isFinite(minutes)
              ? t('journey.next', { stop: nextStopName, min: minutes })
              : t('journey.nextNoMinutes', { stop: nextStopName })
            : t('journey.waitingLive')}
        </p>
      </div>
      <button
        type="button"
        onClick={onToggleFollow}
        aria-pressed={following}
        aria-label={t('journey.followStops')}
        title={t('journey.followStops')}
        className={cn(
          'flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full transition-colors',
          following ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground hover:text-foreground'
        )}
      >
        <Navigation className={cn('h-3.5 w-3.5', following && 'fill-current')} />
      </button>
      <button
        type="button"
        onClick={onClose}
        aria-label={t('journey.leaveFollow')}
        title={t('journey.leaveFollow')}
        className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}