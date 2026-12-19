import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ChevronDown, Footprints, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { liveForLeg } from '@/lib/journeyLive';
import JourneyStopTimeline from '@/components/transit/JourneyStopTimeline';
import JourneyProgressBar from '@/components/transit/JourneyProgressBar';
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle } from '@/components/ui/drawer';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';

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

function distanceLabel(metres) {
  const m = Number(metres) || 0;
  return m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${Math.round(m)} m`;
}

const LINE = 'absolute left-1/2 top-2 h-[calc(100%_-_0.5rem)] -translate-x-1/2';

// The left rail of one step: dashed for a walk, the route's own colour for the
// ride, with the step's marker sitting where it starts.
function Rail({ isLast, color, dashed }) {
  return (
    <span className="relative w-4 flex-shrink-0" aria-hidden="true">
      {!isLast &&
        (dashed ? (
          <span className={cn(LINE, 'w-0 border-l-2 border-dashed border-muted-foreground/40')} />
        ) : (
          <span className={cn(LINE, 'w-[3px] rounded-full')} style={{ backgroundColor: color }} />
        ))}
      <span
        className={cn(
          'absolute left-1/2 top-1.5 -translate-x-1/2 rounded-full border-2 border-card',
          dashed ? 'h-2.5 w-2.5 bg-muted-foreground/40' : 'h-3 w-3'
        )}
        style={dashed ? undefined : { backgroundColor: color }}
      />
    </span>
  );
}

// The chosen journey, read top to bottom like a directions app: the walk to the
// stop, the bus, any transfer, and the walk at the end. The stop list lives in
// its own sheet, opened from the ride itself.
export default function JourneyDetail({
  option,
  vehicles,
  feedAt,
  onBack,
  onClose,
  started,
  tracked,
  passenger,
  destination,
  arrived,
  resumeSignal,
  focusStop,
  onEnd,
}) {
  const [stopsOpen, setStopsOpen] = useState(false);
  const [stopsIndex, setStopsIndex] = useState(0);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const stopsBox = useRef(null);

  const legs = Array.isArray(option?.legs) ? option.legs : [];
  const pairs = [];
  legs.forEach((leg, index) => {
    if (leg.kind !== 'board') return;
    const ride = legs[index + 1]?.kind === 'ride' ? legs[index + 1] : null;
    if (ride) pairs.push({ board: leg, ride });
  });

  // Resuming from the map opens the stop sheet on the bus the rider is on.
  useEffect(() => {
    if (!resumeSignal) return;
    setStopsIndex(0);
    setStopsOpen(true);
  }, [resumeSignal]);

  // The sheet opens on the stop the bus is at, not at the top of the list. The
  // live position keeps changing, so the scroll happens once, on opening, and
  // never pulls the list back while it is being read.
  const focusRef = useRef(focusStop);
  focusRef.current = focusStop;
  useEffect(() => {
    if (!stopsOpen || !stopsBox.current) return;
    const row = Number.isFinite(focusRef.current) ? focusRef.current : 0;
    stopsBox.current.scrollTop = Math.max(0, row * 44 - 44);
  }, [stopsOpen]);

  if (!option || !pairs.length) return null;

  const firstWalk = legs[0]?.kind === 'walk' ? legs[0] : null;
  const lastLeg = legs[legs.length - 1];
  const finalWalk = lastLeg?.kind === 'walk' && lastLeg !== firstWalk ? lastLeg : null;
  const transfers = pairs.length - 1;
  const active = pairs[Math.min(stopsIndex, pairs.length - 1)];

  const rows = [];
  if (firstWalk) {
    rows.push({ key: 'walk-0', type: 'walk', leg: firstWalk, to: pairs[0].board.stop?.name });
  }
  pairs.forEach((pair, index) => {
    if (index > 0) {
      rows.push({
        key: `transfer-${index}`,
        type: 'transfer',
        name: pair.board.transfer_from || pair.board.stop?.name,
      });
    }
    rows.push({ key: `ride-${index}`, type: 'ride', pair, index, showStop: index === 0 && !firstWalk });
  });
  if (finalWalk) rows.push({ key: 'walk-end', type: 'walk', leg: finalWalk, to: finalWalk.to_name });

  const openStops = (index) => {
    setStopsIndex(index);
    setStopsOpen(true);
  };

  return (
    <div>
      <div className="mb-3 flex items-center gap-1">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back to the journey options"
          className="-ml-1.5 flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full text-foreground transition-colors hover:bg-muted"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>
        <p className="min-w-0 truncate text-[16px] font-semibold leading-snug text-foreground">
          {option.total_minutes} min · arrive {option.arrive_at}
        </p>
        {transfers > 0 && (
          <p className="flex-shrink-0 text-[14px] leading-snug text-muted-foreground">
            {transfers} transfer{transfers === 1 ? '' : 's'}
          </p>
        )}
        <button
          type="button"
          onClick={onClose}
          aria-label="Close the journey view"
          className="-mr-1.5 ml-auto flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {started && tracked && (
        <JourneyProgressBar
          option={option}
          tracked={tracked}
          passenger={passenger}
          destination={destination}
        />
      )}

      {arrived && (
        <p className="mb-3 rounded-lg bg-primary/10 px-3 py-2 text-[14px] font-semibold text-primary">
          You have arrived
        </p>
      )}

      <ol>
        {rows.map((row, index) => {
          const isLast = index === rows.length - 1;

          if (row.type === 'walk') {
            return (
              <li key={row.key} className="flex gap-3">
                <Rail isLast={isLast} dashed />
                <div className={cn('min-w-0 flex-1', isLast ? 'pb-0' : 'pb-4')}>
                  <p className="flex items-center gap-1.5 text-[15px] font-semibold leading-snug text-foreground">
                    <Footprints className="h-4 w-4 flex-shrink-0 text-muted-foreground" aria-hidden="true" />
                    {row.leg.minutes} min · {distanceLabel(row.leg.metres)}
                  </p>
                  {row.to && (
                    <p className="mt-0.5 truncate text-[14px] leading-snug text-muted-foreground">{row.to}</p>
                  )}
                </div>
              </li>
            );
          }

          if (row.type === 'transfer') {
            return (
              <li key={row.key} className="flex gap-3">
                <Rail isLast={isLast} color="hsl(var(--muted-foreground) / 0.3)" />
                <div className="min-w-0 flex-1 pb-4">
                  <p className="truncate text-[14px] leading-snug text-muted-foreground">
                    Transfer · <span className="text-foreground">{row.name}</span>
                  </p>
                </div>
              </li>
            );
          }

          const { board, ride } = row.pair;
          const color = board.route_color || ride.route_color || '#0f766e';
          const stops = Number.isFinite(ride.stop_count)
            ? ride.stop_count
            : Math.max(1, (ride.stops?.length || 1) - 1);
          const live = Boolean(liveForLeg(ride, vehicles, feedAt));

          return (
            <li key={row.key} className="flex gap-3">
              <Rail isLast={isLast} color={color} />
              <div className="min-w-0 flex-1 pb-4">
                <button
                  type="button"
                  onClick={() => openStops(row.index)}
                  aria-label="Show stops"
                  className="-mx-1.5 w-[calc(100%_+_0.75rem)] rounded-lg px-1.5 py-0.5 text-left transition-colors hover:bg-muted/50"
                >
                  {row.showStop && board.stop?.name && (
                    <p className="truncate text-[14px] leading-snug text-muted-foreground">{board.stop.name}</p>
                  )}
                  <p className="flex items-center gap-2">
                    <span
                      className="flex-shrink-0 rounded px-1.5 py-0.5 text-[12px] font-bold"
                      style={{ backgroundColor: color, color: readableText(color) }}
                    >
                      {board.route_short}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-[15px] font-semibold leading-snug text-foreground">
                      to {board.headsign || board.route_long || 'your stop'}
                    </span>
                  </p>
                  <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[14px] leading-snug text-muted-foreground">
                    <span>
                      {stops} stops · {ride.minutes} min
                    </span>
                    {live && (
                      <span className="flex items-center gap-1 text-primary">
                        <span className="h-1.5 w-1.5 rounded-full bg-primary" aria-hidden="true" />
                        live
                      </span>
                    )}
                    <span className="ml-auto flex flex-shrink-0 items-center gap-0.5 text-[13px] font-semibold text-primary">
                      Stops
                      <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                  </p>
                </button>
              </div>
            </li>
          );
        })}
      </ol>

      {started && (
        <button
          type="button"
          onClick={() => setConfirmEnd(true)}
          className="mt-1 w-full rounded-lg py-2 text-[14px] font-semibold text-destructive transition-colors hover:bg-destructive/10"
        >
          End journey
        </button>
      )}

      <AlertDialog open={confirmEnd} onOpenChange={setConfirmEnd}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>End this journey?</AlertDialogTitle>
            <AlertDialogDescription>
              Live progress and the bus on the map stop updating.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep going</AlertDialogCancel>
            <AlertDialogAction onClick={onEnd}>End journey</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Drawer open={stopsOpen} onOpenChange={setStopsOpen} shouldScaleBackground={false}>
        <DrawerContent className="max-h-[85dvh]">
          <DrawerHeader className="pb-1 text-left">
            <DrawerTitle className="flex items-center gap-2 text-[16px]">
              <span
                className="flex-shrink-0 rounded px-1.5 py-0.5 text-[12px] font-bold"
                style={{
                  backgroundColor: active.board.route_color || '#0f766e',
                  color: readableText(active.board.route_color),
                }}
              >
                {active.board.route_short}
              </span>
              <span className="truncate">
                to {active.board.headsign || active.board.route_long || 'your stop'}
              </span>
            </DrawerTitle>
          </DrawerHeader>
          <div ref={stopsBox} className="max-h-[60dvh] overflow-y-auto px-4 pb-8 pt-1">
            <JourneyStopTimeline
              leg={{ ...active.ride, route_color: active.board.route_color }}
              vehicle={liveForLeg(active.ride, vehicles, feedAt)}
            />
          </div>
        </DrawerContent>
      </Drawer>
    </div>
  );
}