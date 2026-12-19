import { useEffect, useState } from 'react';
import { ChevronDown, Clock } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { cn } from '@/lib/utils';
import { clockSeconds, headsignLabel } from '@/lib/journeyLive';
import { useLanguage } from '@/lib/i18n/LanguageProvider';

// Where to get on: the stop, the route as a filled pill, where it is headed and
// when it leaves. Under it, the next departures of the same route from the same
// stop, straight from the published schedule.
export default function JourneyBoardRow({ leg, live, rowRef }) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const [departures, setDepartures] = useState(null);

  useEffect(() => {
    const after = clockSeconds(leg.depart_at);
    if (!leg.pattern || !leg.stop?.id || after === null) {
      setDepartures([]);
      return undefined;
    }
    let alive = true;
    setDepartures(null);
    base44.functions
      .invoke('etsLiveTransit', { action: 'next_departures', pattern: leg.pattern, stop_id: leg.stop.id, after })
      .then(({ data }) => {
        if (alive) setDepartures(Array.isArray(data?.departures) ? data.departures : []);
      })
      .catch(() => {
        if (alive) setDepartures([]);
      });
    return () => {
      alive = false;
    };
  }, [leg.pattern, leg.stop?.id, leg.depart_at]);

  const next = departures?.[0] || null;
  const headsign = headsignLabel(leg);

  return (
    <div ref={rowRef} className="rounded-xl border border-border/50 bg-background/60">
      <div className="p-2.5">
        {leg.transfer_from && (
          <p className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
            {t('journey.transferAt', { stop: leg.transfer_from })}
          </p>
        )}
        <p className="truncate text-[13px] font-semibold text-foreground">{leg.stop?.name}</p>
        <p className="mt-1 flex flex-wrap items-center gap-1.5">
          <span
            className="rounded px-1.5 py-0.5 text-[10px] font-bold text-white"
            style={{ backgroundColor: leg.route_color || '#1a73e8' }}
          >
            {leg.route_short}
          </span>
          <span className="min-w-0 truncate text-[11px] text-muted-foreground">
            {headsign ? t('journey.toHeadsign', { headsign }) : leg.route_long || ''}
          </span>
        </p>
        <p className="mt-1 flex items-center gap-1.5 text-[11px]">
          <Clock className="h-3 w-3 flex-shrink-0 text-muted-foreground" />
          <span className="font-semibold text-foreground">{leg.depart_at}</span>
          <span
            className={cn(
              'rounded px-1.5 py-0.5 text-[10px] font-bold',
              live ? 'bg-primary/15 text-primary' : 'bg-muted text-muted-foreground'
            )}
          >
            {live ? t('journey.live') : t('journey.scheduled')}
          </span>
        </p>
      </div>

      {next && (
        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          aria-expanded={open}
          className="flex w-full items-center justify-between gap-2 border-t border-border/50 px-2.5 py-1.5 text-left"
        >
          <span className="truncate text-[11px] font-semibold text-primary">
            {t('journey.alsoAt', { time: next.depart_at })}
          </span>
          <ChevronDown
            className={cn('h-3 w-3 flex-shrink-0 text-muted-foreground transition-transform', open && 'rotate-180')}
          />
        </button>
      )}

      {open && departures?.length > 0 && (
        <ul className="space-y-1 border-t border-border/50 px-3 py-2">
          {departures.map((departure) => (
            <li
              key={`${departure.at}-${departure.trip_id || ''}`}
              className="flex items-center justify-between gap-2 text-[11px]"
            >
              <span className="font-semibold text-foreground">{departure.depart_at}</span>
              <span className="text-muted-foreground">{t('journey.scheduled')}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}