import { useEffect, useRef } from 'react';
import { Bus, Flag, MapPin, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { liveForLeg, rideState } from '@/lib/journeyLive';

// One fixed row per stop, so the live bus can sit at its exact place between two
// of them and glide down the line as it travels.
const ROW_H = 26;

// Route colours come from the schedule and some are pale: the label on them stays
// readable instead of white on yellow.
function readableText(hex) {
  const clean = String(hex || '').replace('#', '');
  if (clean.length !== 6) return '#ffffff';
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return 0.299 * r + 0.587 * g + 0.114 * b > 165 ? '#131720' : '#ffffff';
}

// The bus route of the chosen journey, as a vertical rail over the map: every
// stop from boarding to getting off, the live bus on the line, and a tap on any
// stop to bring the map to it.
export default function JourneyMapRail({ option, vehicles, feedAt, onSelectStop, onClose }) {
  const legs = Array.isArray(option?.legs) ? option.legs : [];
  const board = legs.find((leg) => leg.kind === 'board');
  const ride = legs.find((leg) => leg.kind === 'ride');
  const stops = Array.isArray(ride?.stops) ? ride.stops : [];
  const last = stops.length - 1;

  const vehicle = ride ? liveForLeg(ride, vehicles, feedAt) : null;
  const state = ride ? rideState(ride, vehicle) : null;
  const activeIndex = state?.live ? Math.min(last, Math.floor(state.position)) : 0;

  const boxRef = useRef(null);

  // The list follows the bus, so the stop it is heading for is always in view.
  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const target = activeIndex * ROW_H + ROW_H / 2 - box.clientHeight / 2;
    box.scrollTo({ top: Math.max(0, target), behavior: 'smooth' });
  }, [activeIndex]);

  if (!board || !ride || stops.length < 2) return null;

  const color = ride.route_color || board.route_color || '#0f766e';
  const alight = stops[last];

  return (
    <div className="pointer-events-auto absolute left-3 top-3 z-10 w-[150px] overflow-hidden rounded-xl border border-border/60 bg-card/95 shadow-lg backdrop-blur sm:w-[176px]">
      <div className="flex items-start gap-1.5 border-b border-border/50 px-2 py-1.5">
        <span
          className="mt-px flex-shrink-0 rounded px-1.5 py-0.5 text-[10px] font-bold"
          style={{ backgroundColor: color, color: readableText(color) }}
        >
          {board.route_short}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[11px] font-bold leading-tight text-foreground">
            to {board.headsign || alight?.name}
          </p>
          <p className="truncate text-[9px] font-semibold text-muted-foreground">
            {state.live
              ? `${state.remainingStops} stop${state.remainingStops === 1 ? '' : 's'} · ${
                  state.etaLabel ? `arrive ${state.etaLabel}` : `${state.remainingMinutes} min`
                }`
              : `arrive ${option.arrive_at}`}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Hide journey rail"
          className="-mr-0.5 flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <X className="h-3 w-3" />
        </button>
      </div>

      <div
        ref={boxRef}
        className="relative max-h-[220px] overflow-y-auto overscroll-contain py-1.5"
      >
        <div className="relative" style={{ height: `${stops.length * ROW_H}px` }}>
          <span className="absolute bottom-3 left-[13px] top-3 w-0.5 bg-border" aria-hidden="true" />

          {stops.map((stop, index) => {
            const passed = state.live && index < state.index;
            const isBoard = index === 0;
            const isAlight = index === last;
            return (
              <button
                key={`${stop.id || stop.name}-${index}`}
                type="button"
                onClick={() => onSelectStop?.(stop)}
                className="absolute inset-x-0 flex items-center gap-1.5 pr-1.5 text-left transition-colors hover:bg-muted/70"
                style={{ top: index * ROW_H, height: ROW_H }}
              >
                <span
                  className={cn(
                    'absolute left-[13px] -translate-x-1/2 rounded-full border-2',
                    isBoard || isAlight ? 'h-2.5 w-2.5' : 'h-1.5 w-1.5',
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
                    'min-w-0 flex-1 truncate pl-[22px] text-[10px] leading-tight',
                    passed
                      ? 'text-muted-foreground/70'
                      : isBoard || isAlight
                        ? 'font-semibold text-foreground'
                        : 'text-foreground'
                  )}
                >
                  {stop.name}
                </span>
                {isBoard && <MapPin className="h-2.5 w-2.5 flex-shrink-0 text-primary" aria-hidden="true" />}
                {isAlight && <Flag className="h-2.5 w-2.5 flex-shrink-0 text-destructive" aria-hidden="true" />}
              </button>
            );
          })}

          {state.live && (
            <span
              className="pointer-events-none absolute left-[13px] z-10 -translate-x-1/2 -translate-y-1/2 transition-[top] duration-700 ease-out"
              style={{ top: state.position * ROW_H + ROW_H / 2 }}
              aria-hidden="true"
            >
              <span
                className="flex h-4 w-4 items-center justify-center rounded-full border-2 border-card shadow-md ring-4 ring-primary/20"
                style={{ backgroundColor: color, color: readableText(color) }}
              >
                <Bus className="h-2.5 w-2.5" />
              </span>
            </span>
          )}
        </div>
      </div>
    </div>
  );
}