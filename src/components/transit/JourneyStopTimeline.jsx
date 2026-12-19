import { Bus, Flag, MapPin } from 'lucide-react';
import { cn } from '@/lib/utils';
import { rideState } from '@/lib/journeyLive';

// Every stop is one fixed row, so the live bus can be drawn at its exact place
// between two of them and glide down the line as it travels.
const ROW_H = 44;

// The ride as a vertical timeline: stops behind the bus are muted, the bus sits
// where it actually is, and the boarding and alighting stops are called out.
export default function JourneyStopTimeline({ leg, vehicle, onSelectStop }) {
  const stops = Array.isArray(leg?.stops) ? leg.stops : [];
  if (stops.length < 2) return null;

  const state = rideState(leg, vehicle);
  const last = stops.length - 1;
  const color = leg?.route_color || '#0f766e';

  // The delay is read from where the bus is against the timetable, so it only
  // appears once a live position can support it.
  const delay = state.live ? state.delayMinutes : null;
  const delayLabel = Number.isFinite(delay)
    ? Math.abs(delay) < 1
      ? 'on time'
      : delay > 0
        ? `${delay} min late`
        : `${-delay} min early`
    : null;

  return (
    <div>
      <p className="mb-1 flex items-center justify-between gap-2 text-[10px] font-semibold">
        <span className="text-muted-foreground">
          {state.live ? `${state.remainingStops} stops to go` : `${last} stops`}
        </span>
        <span className="flex items-center gap-1">
          {delayLabel && (
            <span
              className={cn(
                'rounded px-1 py-0.5 text-[9px] font-bold',
                Number.isFinite(delay) && delay >= 1
                  ? 'bg-destructive/10 text-destructive'
                  : 'bg-primary/10 text-primary'
              )}
            >
              {delayLabel}
            </span>
          )}
          <span className={state.live ? 'text-primary' : 'text-muted-foreground'}>
            {state.live
              ? state.etaLabel
                ? `arrive ${state.etaLabel}`
                : `${state.remainingMinutes} min`
              : 'Scheduled'}
          </span>
        </span>
      </p>

      <div className="relative" style={{ height: `${stops.length * ROW_H}px` }}>
        <span className="absolute bottom-4 left-[9px] top-4 w-0.5 bg-border" aria-hidden="true" />

        {stops.map((stop, index) => {
          const passed = state.live && index < state.index;
          const isBoard = index === 0;
          const isAlight = index === last;
          return (
            <button
              key={`${stop.id}-${index}`}
              type="button"
              onClick={() => onSelectStop?.(stop)}
              className="absolute inset-x-0 flex items-center gap-2 rounded-lg pr-1 text-left transition-colors hover:bg-muted/60"
              style={{ top: index * ROW_H, height: ROW_H }}
            >
              <span
                className={cn(
                  'absolute left-[9px] -translate-x-1/2 rounded-full border-2',
                  isBoard || isAlight ? 'h-3 w-3' : 'h-2 w-2',
                  passed
                    ? 'border-muted-foreground/40 bg-muted-foreground/30'
                    : isBoard
                      ? 'border-primary bg-primary'
                      : isAlight
                        ? 'border-destructive bg-card'
                        : 'border-primary/40 bg-card'
                )}
                aria-hidden="true"
              />
              <span
                className={cn(
                  'min-w-0 flex-1 truncate pl-6 text-[12px]',
                  passed
                    ? 'text-muted-foreground/70'
                    : isBoard || isAlight
                      ? 'font-semibold text-foreground'
                      : 'text-foreground'
                )}
              >
                {stop.name}
              </span>
              {isBoard && (
                <span className="flex flex-shrink-0 items-center gap-0.5 rounded bg-primary/15 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-primary">
                  <MapPin className="h-2.5 w-2.5" />
                  Board
                </span>
              )}
              {isAlight && (
                <span className="flex flex-shrink-0 items-center gap-0.5 rounded bg-destructive/10 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-destructive">
                  <Flag className="h-2.5 w-2.5" />
                  Get off
                </span>
              )}
            </button>
          );
        })}

        {state.live && (
          <span
            className="pointer-events-none absolute left-[9px] z-10 -translate-x-1/2 -translate-y-1/2 transition-[top] duration-700 ease-out"
            style={{ top: state.position * ROW_H + ROW_H / 2 }}
            aria-hidden="true"
          >
            <span
              className="flex h-5 w-5 items-center justify-center rounded-full border-2 border-card text-white shadow-md ring-4 ring-primary/20"
              style={{ backgroundColor: color }}
            >
              <Bus className="h-3 w-3" />
            </span>
          </span>
        )}
      </div>
    </div>
  );
}