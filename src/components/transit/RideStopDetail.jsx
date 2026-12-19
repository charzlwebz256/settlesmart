import { useEffect, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { Loader2, X } from 'lucide-react';
import { clockSeconds, headsignLabel, minutesToStop } from '@/lib/journeyLive';
import { useLanguage } from '@/lib/i18n/LanguageProvider';

// What one stop on the ride holds: the route being taken from it, the time the
// bus reaches it, and the next departures the published timetable lists there.
export default function RideStopDetail({ selection, vehicle, onClose }) {
  const { t } = useLanguage();
  const stop = selection?.stop || null;
  const leg = selection?.leg || null;
  const [departures, setDepartures] = useState(null);
  const [loading, setLoading] = useState(false);
  const after = clockSeconds(stop?.at);

  useEffect(() => {
    if (!stop?.id || !leg?.pattern || !Number.isFinite(after)) {
      setDepartures(null);
      return undefined;
    }
    let alive = true;
    setLoading(true);
    setDepartures(null);
    base44.functions
      .invoke('etsLiveTransit', { action: 'next_departures', pattern: leg.pattern, stop_id: stop.id, after })
      .then(({ data }) => {
        if (alive) setDepartures(data?.departures || []);
      })
      .catch(() => {
        if (alive) setDepartures([]);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [stop?.id, leg?.pattern, after]);

  if (!stop) return null;
  const minutes = selection.passed ? null : minutesToStop(stop, vehicle);

  return (
    <div className="absolute inset-x-0 bottom-0 z-20 rounded-t-2xl border-t border-border/60 bg-card p-3 shadow-[0_-12px_28px_-18px_rgba(0,0,0,0.55)]">
      <div className="flex items-start gap-2">
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[13px] font-bold text-foreground">{stop.name}</span>
          <span className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[10px] font-semibold text-muted-foreground">
            {leg?.route_short && (
              <span
                className="rounded px-1.5 py-0.5 text-[10px] font-bold text-white"
                style={{ backgroundColor: leg.route_color || '#1a73e8' }}
              >
                {leg.route_short}
              </span>
            )}
            <span className="min-w-0 truncate">{headsignLabel(leg)}</span>
          </span>
        </span>
        <button
          type="button"
          onClick={onClose}
          aria-label={t('journey.close')}
          title={t('journey.close')}
          className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <dl className="mt-2 grid grid-cols-2 gap-2 text-[11px]">
        <div className="rounded-lg bg-muted/40 p-2">
          <dt className="text-[9px] font-bold uppercase tracking-wide text-muted-foreground">
            {t('journey.stopTime')}
          </dt>
          <dd className="font-semibold text-foreground">{stop.at || '—'}</dd>
        </div>
        <div className="rounded-lg bg-muted/40 p-2">
          <dt className="text-[9px] font-bold uppercase tracking-wide text-muted-foreground">
            {t('journey.busArrives')}
          </dt>
          <dd className="font-semibold text-foreground">
            {selection.passed
              ? t('journey.passed')
              : Number.isFinite(minutes)
                ? t('journey.minShort', { min: minutes })
                : t('journey.scheduledShort')}
          </dd>
        </div>
      </dl>

      <div className="mt-2">
        <p className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
          {t('journey.nextDepartures')}
        </p>
        {loading ? (
          <p className="mt-1 flex items-center gap-1.5 text-[11px] text-muted-foreground">
            <Loader2 className="h-3 w-3 animate-spin" />
            {t('journey.loading')}
          </p>
        ) : departures && departures.length ? (
          <ul className="mt-1 flex flex-wrap gap-1.5">
            {departures.map((departure) => (
              <li
                key={departure.at}
                className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-bold text-primary"
              >
                {departure.depart_at}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-1 text-[11px] text-muted-foreground">{t('journey.noDepartures')}</p>
        )}
      </div>
    </div>
  );
}