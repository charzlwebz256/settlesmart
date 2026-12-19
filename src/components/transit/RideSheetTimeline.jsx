import { Bus, Check, ChevronRight, Flag, Footprints } from 'lucide-react';
import { cn } from '@/lib/utils';
import { formatDistance, headsignLabel, minutesToStop } from '@/lib/journeyLive';
import { useLanguage } from '@/lib/i18n/LanguageProvider';

// One walk leg, named above the place it leads to.
function WalkLeg({ leg }) {
  const { t } = useLanguage();
  return (
    <li className="relative flex items-start gap-2 py-2 pl-6">
      <span className="absolute left-[7px] top-0 h-full w-0.5 bg-border" aria-hidden="true" />
      <span className="absolute left-0 top-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-muted text-muted-foreground">
        <Footprints className="h-2.5 w-2.5" />
      </span>
      <span className="min-w-0">
        <span className="block text-[12px] font-semibold text-foreground">
          {t('journey.walkRow', { min: leg.minutes, dist: formatDistance(leg.metres) })}
        </span>
        <span className="block truncate text-[10px] text-muted-foreground">
          {t('journey.toPlace', { name: leg.to_name })}
        </span>
      </span>
    </li>
  );
}

// The ride leg, named above its stops: the route as a filled pill, where it is
// headed, and where to get on.
function RideLegHeader({ leg, board }) {
  const { t } = useLanguage();
  return (
    <div className="relative flex items-start gap-2 py-2 pl-6">
      <span className="absolute left-[7px] top-0 h-full w-0.5 bg-primary/40" aria-hidden="true" />
      <span
        className="absolute left-0 top-2 flex h-4 w-4 items-center justify-center rounded-full text-white"
        style={{ backgroundColor: board?.route_color || '#1a73e8' }}
      >
        <Bus className="h-2.5 w-2.5" />
      </span>
      <span className="min-w-0">
        <span className="flex flex-wrap items-center gap-1.5">
          <span
            className="rounded px-1.5 py-0.5 text-[10px] font-bold text-white"
            style={{ backgroundColor: board?.route_color || '#1a73e8' }}
          >
            {board?.route_short || '—'}
          </span>
          <span className="min-w-0 truncate text-[12px] font-semibold text-foreground">
            {headsignLabel(board) || board?.route_long || ''}
          </span>
        </span>
        <span className="mt-0.5 block truncate text-[10px] text-muted-foreground">
          {board
            ? t('journey.boardAt', { stop: board.stop?.name || '', time: board.depart_at || '' })
            : t('journey.rideLegName', { stops: leg.stop_count, min: leg.minutes })}
        </span>
      </span>
    </div>
  );
}

// Every stop of every leg on one continuous line: passed stops dimmed with a
// tick, the next stop carrying the bus marker, and the times still to come.
export default function RideSheetTimeline({
  option,
  destination,
  activeIndex,
  reached,
  live,
  vehicle,
  nextIndex,
  arrived,
  nextRef,
  onStopSelect,
}) {
  const { t } = useLanguage();
  if (!option) return null;

  return (
    <ol className="pb-2">
      {option.legs.map((leg, index) => {
        if (leg.kind === 'board') return null;
        if (leg.kind === 'walk') return <WalkLeg key={`w-${index}`} leg={leg} />;

        const board = option.legs[index - 1]?.kind === 'board' ? option.legs[index - 1] : null;
        const stops = leg.stops || [];
        const progress = index === activeIndex ? reached : -1;

        return (
          <li key={`r-${index}`} className="list-none">
            <RideLegHeader leg={leg} board={board} />
            <ol>
              {stops.map((stop, stopIndex) => {
                const passed = progress >= 0 && stopIndex <= progress;
                const isNext = index === activeIndex && live && stopIndex === nextIndex;
                // The first stop of a ride is where the rider gets on, the last
                // is where they get off: both are named on the line itself.
                const isBoard = stopIndex === 0;
                const isAlight = stopIndex === stops.length - 1 && stops.length > 1;
                const minutes = isNext ? minutesToStop(stop, vehicle) : null;
                return (
                  <li key={`${stop.id}-${stopIndex}`} ref={isNext ? nextRef : null} className="list-none">
                    <button
                      type="button"
                      onClick={() => onStopSelect?.({ stop, leg, passed, isNext })}
                      className="relative flex w-full items-start gap-2 py-1 pl-6 pr-1 text-left transition-colors hover:bg-muted/50"
                    >
                    <span
                      className={cn('absolute left-[7px] top-0 h-full w-0.5', passed ? 'bg-primary/30' : 'bg-border')}
                      aria-hidden="true"
                    />
                    <span className="absolute left-0 top-1 flex h-4 w-4 items-center justify-center">
                      {isNext ? (
                        <span className="flex h-4 w-4 items-center justify-center rounded-full bg-primary text-primary-foreground ring-4 ring-primary/20">
                          <Bus className="h-2.5 w-2.5 animate-pulse" />
                        </span>
                      ) : isAlight ? (
                        <span className="flex h-4 w-4 items-center justify-center rounded-full bg-accent text-accent-foreground">
                          <Flag className="h-2.5 w-2.5" />
                        </span>
                      ) : passed ? (
                        <Check className="h-3 w-3 text-primary/60" />
                      ) : (
                        <span className="h-2 w-2 rounded-full border-2 border-muted-foreground/50 bg-card" />
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span
                        className={cn(
                          'block truncate text-[12px]',
                          passed ? 'text-muted-foreground' : isNext ? 'font-bold text-foreground' : 'font-medium text-foreground'
                        )}
                      >
                        {stop.name}
                      </span>
                      {isNext && (
                        <span className="mt-0.5 flex items-center gap-1 text-[10px] font-bold text-primary">
                          <Bus className="h-2.5 w-2.5" />
                          {t('journey.nextStop')}
                          {Number.isFinite(minutes) ? ` · ${t('journey.minShort', { min: minutes })}` : ''}
                        </span>
                      )}
                      {isBoard && !isAlight && (
                        <span className="mt-0.5 block text-[10px] font-bold uppercase tracking-wide text-primary">
                          {t('journey.boardHere')}
                        </span>
                      )}
                      {isAlight && (
                        <span className="mt-0.5 block text-[10px] font-bold uppercase tracking-wide text-accent">
                          {t('journey.getOffHere')}
                        </span>
                      )}
                    </span>
                    {!passed && stop.at && (
                      <span className="flex-shrink-0 pt-0.5 text-[11px] font-semibold text-muted-foreground">{stop.at}</span>
                    )}
                    <ChevronRight className="mt-0.5 h-3 w-3 flex-shrink-0 text-muted-foreground/60" aria-hidden="true" />
                    </button>
                  </li>
                );
              })}
            </ol>
          </li>
        );
      })}

      {/* The line always runs on to the destination, not just the last stop. */}
      <li ref={arrived ? nextRef : null} className="relative flex items-start gap-2 py-2 pl-6">
        <span className="absolute left-[7px] top-0 h-full w-0.5 bg-border" aria-hidden="true" />
        <span className="absolute left-0 top-1 flex h-4 w-4 items-center justify-center rounded-full bg-primary text-primary-foreground">
          <Flag className="h-2.5 w-2.5" />
        </span>
        <span className="min-w-0">
          <span className={cn('block truncate text-[12px] font-bold', arrived ? 'text-primary' : 'text-foreground')}>
            {arrived ? t('journey.arrived') : destination || t('journey.destination')}
          </span>
          {arrived && destination && (
            <span className="block truncate text-[10px] text-muted-foreground">{destination}</span>
          )}
        </span>
      </li>
    </ol>
  );
}