import { X } from 'lucide-react';
import { useLanguage } from '@/lib/i18n/LanguageProvider';
import { compassPoint, reportedAgo } from '@/lib/etsLive';

// What a tapped live bus shows: its route, the direction it is travelling, the
// vehicle and how long ago it reported. No arrival countdown is shown: the
// city publishes positions, not trip updates.
export default function LiveBusCard({ bus, onClose }) {
  const { t } = useLanguage();
  const ago = reportedAgo(bus.timestamp);
  const reported = !ago
    ? t('transitLive.notReported')
    : ago.unit === 'now'
      ? t('transitLive.reportedNow')
      : ago.unit === 'seconds'
        ? t('transitLive.reportedSeconds', { n: ago.value })
        : t('transitLive.reportedMinutes', { n: ago.value });
  const direction = Number.isFinite(bus.bearing)
    ? `${compassPoint(bus.bearing)} · ${Math.round(bus.bearing)}°`
    : t('transitLive.notReported');

  return (
    <div className="absolute left-3 top-3 z-20 w-[min(17rem,calc(100%-1.5rem))] rounded-xl border border-primary/40 bg-card/95 p-3 shadow-xl backdrop-blur">
      <div className="flex items-start justify-between gap-2">
        <p className="text-[10px] font-bold uppercase tracking-wide text-primary">
          {t('transitLive.liveBus')}
        </p>
        <button
          type="button"
          onClick={onClose}
          aria-label={t('transitLive.close')}
          className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <p className="mt-0.5 font-heading text-sm font-bold leading-tight">
        {t('transitLive.route')} {bus.route_id || '—'}
      </p>

      <dl className="mt-2 space-y-1 text-[11px]">
        <div className="flex items-baseline justify-between gap-2">
          <dt className="text-muted-foreground">{t('transitLive.vehicle')}</dt>
          <dd className="font-semibold text-foreground">{bus.vehicle_label || '—'}</dd>
        </div>
        <div className="flex items-baseline justify-between gap-2">
          <dt className="text-muted-foreground">{t('transitLive.direction')}</dt>
          <dd className="font-semibold text-foreground">{direction}</dd>
        </div>
      </dl>

      <p className="mt-2 text-[10px] font-semibold text-muted-foreground">{reported}</p>
    </div>
  );
}