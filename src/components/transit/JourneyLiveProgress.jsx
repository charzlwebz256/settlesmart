import { Bus, Flag, Footprints, Radio } from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  estimatedArrival,
  formatDistance,
  headsignLabel,
  minutesToArrival,
  stopsRemaining,
} from '@/lib/journeyLive';
import { edmontonNow } from '@/lib/edmontonTime';
import { useLanguage } from '@/lib/i18n/LanguageProvider';

// One figure of the journey, the way a transit app prints it.
function Stat({ label, value, detail, strong }) {
  return (
    <div className="min-w-0 rounded-lg bg-muted/40 px-2 py-1.5">
      <p className="text-[9px] font-bold uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className={cn('truncate text-[12px] leading-tight', strong ? 'font-bold text-foreground' : 'font-semibold text-foreground')}>
        {value}
      </p>
      {detail && <p className="truncate text-[9px] text-muted-foreground">{detail}</p>}
    </div>
  );
}

/**
 * The ride at a glance: the bus being taken, where it is now, what is left of
 * the trip and the two walks at either end. Everything shown comes from the
 * published timetable and the live position, never from an estimate invented
 * here: with no live report the panel says so and keeps the schedule.
 */
export default function JourneyLiveProgress({
  option,
  reached,
  stops,
  vehicle,
  board,
  walkToBoard,
  finalWalk,
  destination,
}) {
  const { t } = useLanguage();
  const now = edmontonNow();
  const live = Boolean(vehicle);
  const alight = stops[stops.length - 1] || null;
  const next = reached >= 0 ? stops[reached + 1] || null : stops[0] || null;
  const current = reached >= 0 ? stops[reached] || null : null;
  const left = stopsRemaining(stops, reached);
  const minutesLeft = minutesToArrival(stops, now.seconds);
  const walkMinutes = Number(finalWalk?.minutes) || 0;
  const estimate = live ? estimatedArrival(stops, now.seconds, walkMinutes) : null;

  return (
    <section className="space-y-1.5 border-b border-border/50 px-3 py-2" aria-label={t('journey.progress')}>
      <div className="flex items-center gap-1.5">
        <span
          className="flex-shrink-0 rounded px-1.5 py-0.5 text-[10px] font-bold text-white"
          style={{ backgroundColor: board?.route_color || '#1a73e8' }}
        >
          {board?.route_short || '—'}
        </span>
        <span className="min-w-0 flex-1 truncate text-[12px] font-semibold text-foreground">
          {headsignLabel(board) || board?.route_long || alight?.name || ''}
        </span>
        {live ? (
          <span className="flex flex-shrink-0 items-center gap-1 rounded-full bg-primary/10 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-primary">
            <Radio className="h-2.5 w-2.5" />
            {t('journey.live')}
          </span>
        ) : (
          <span className="flex-shrink-0 rounded-full bg-muted px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-muted-foreground">
            {t('journey.scheduled')}
          </span>
        )}
      </div>

      <div className="grid grid-cols-4 gap-1.5">
        <Stat
          label={t('journey.nextStopLabel')}
          value={next?.name || alight?.name || '—'}
          detail={current ? t('journey.busAt', { stop: current.name }) : null}
        />
        <Stat
          label={t('journey.stopsLeft')}
          value={left === 1 ? t('journey.oneStopLeft') : t('journey.stopsLeftCount', { n: left })}
        />
        <Stat
          label={t('journey.onBus')}
          value={Number.isFinite(minutesLeft) ? t('journey.minShort', { min: minutesLeft }) : '—'}
          detail={alight?.name || null}
        />
        <Stat
          label={t('journey.arrives')}
          value={estimate || option?.arrive_at || '—'}
          detail={
            estimate && option?.arrive_at && estimate !== option.arrive_at
              ? t('journey.scheduledAt', { time: option.arrive_at })
              : null
          }
          strong
        />
      </div>

      {!live && (
        <p className="text-[10px] leading-snug text-muted-foreground">{t('journey.liveUnavailable')}</p>
      )}

      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-muted-foreground">
        {walkToBoard && (
          <span className="flex min-w-0 items-center gap-1">
            <Footprints className="h-2.5 w-2.5 flex-shrink-0" />
            <span className="truncate">
              {t('journey.walkRow', {
                min: walkToBoard.minutes,
                dist: formatDistance(walkToBoard.metres),
              })}
            </span>
          </span>
        )}
        {alight && (
          <span className="flex min-w-0 items-center gap-1">
            <Bus className="h-2.5 w-2.5 flex-shrink-0" />
            <span className="truncate">{t('journey.getOffHere')}: {alight.name}</span>
          </span>
        )}
        {finalWalk && (
          <span className="flex min-w-0 items-center gap-1">
            <Flag className="h-2.5 w-2.5 flex-shrink-0" />
            <span className="truncate">
              {t('journey.walkRow', {
                min: finalWalk.minutes,
                dist: formatDistance(finalWalk.metres),
              })}{' '}
              {t('journey.toPlace', { name: destination || finalWalk.to_name || '' })}
            </span>
          </span>
        )}
      </div>
    </section>
  );
}