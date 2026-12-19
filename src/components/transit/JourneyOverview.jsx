import { Bus, Clock, Footprints, Flag, MapPin, Timer } from 'lucide-react';
import { cn } from '@/lib/utils';
import { reportedAgo } from '@/lib/etsLive';
import { liveForLeg, rideState } from '@/lib/journeyLive';

function Fact({ icon: Icon, label, value, detail, accent }) {
  return (
    <div className="rounded-xl border border-border/50 bg-background/60 p-2">
      <p className="flex items-center gap-1 text-[9px] font-bold uppercase tracking-wide text-muted-foreground">
        <Icon className="h-2.5 w-2.5 flex-shrink-0" />
        <span className="truncate">{label}</span>
      </p>
      <div className={cn('mt-0.5 truncate font-heading text-[13px] font-bold', accent || 'text-foreground')}>
        {value}
      </div>
      {detail && <p className="truncate text-[10px] text-muted-foreground">{detail}</p>}
    </div>
  );
}

function agoText(vehicle) {
  const ago = vehicle ? reportedAgo(vehicle.timestamp) : null;
  if (!ago) return null;
  if (ago.unit === 'now') return 'just reported';
  if (ago.unit === 'seconds') return `reported ${ago.value}s ago`;
  return `reported ${ago.value} min ago`;
}

// Everything about the selected journey in one glance: the walk to the stop, the
// bus to catch, when it is due, where it is now, and what is left to do.
export default function JourneyOverview({ option, vehicles, feedAt }) {
  const legs = Array.isArray(option?.legs) ? option.legs : [];
  const board = legs.find((leg) => leg.kind === 'board');
  const ride = legs.find((leg) => leg.kind === 'ride');
  if (!board || !ride) return null;

  const walkTo = legs[0]?.kind === 'walk' ? legs[0] : null;
  const lastLeg = legs[legs.length - 1];
  const finalWalk = lastLeg?.kind === 'walk' && lastLeg !== walkTo ? lastLeg : null;

  const vehicle = liveForLeg(ride, vehicles, feedAt);
  const state = rideState(ride, vehicle);
  const stops = Array.isArray(ride.stops) ? ride.stops : [];
  const alight = stops[stops.length - 1];
  const hops = Number.isFinite(ride.stop_count) ? ride.stop_count : Math.max(1, stops.length - 1);

  // The arrival the live position supports: the timetable's own time at the
  // alighting stop, shifted by the delay the bus is actually running.
  const delay = state.live ? state.delayMinutes : null;
  const delayText = Number.isFinite(delay)
    ? Math.abs(delay) < 1
      ? 'On time'
      : delay > 0
        ? `${delay} min late`
        : `${-delay} min early`
    : null;

  return (
    <div className="mb-2 grid grid-cols-2 gap-1.5">
      <Fact
        icon={Bus}
        label="Bus"
        value={
          <span className="flex items-center gap-1.5">
            <span
              className="flex-shrink-0 rounded px-1.5 py-0.5 text-[11px] font-bold text-white"
              style={{ backgroundColor: board.route_color || '#0f766e' }}
            >
              {board.route_short}
            </span>
            <span className="truncate text-[11px] font-semibold">
              to {board.headsign || board.route_long || 'your stop'}
            </span>
          </span>
        }
        detail={board.stop?.name}
      />

      <Fact
        icon={Footprints}
        label="Walk to the stop"
        value={walkTo ? `${walkTo.metres} m · ${walkTo.minutes} min` : 'At the stop'}
        detail={board.stop?.name}
      />

      <Fact
        icon={Clock}
        label="Scheduled"
        value={`${board.depart_at} → ${ride.arrive_at}`}
        detail={delayText || 'City timetable'}
      />

      <Fact
        icon={Timer}
        label="Estimated arrival"
        value={state.live ? state.etaLabel || `${state.remainingMinutes} min` : '—'}
        detail={
          state.live
            ? `at ${alight?.name || 'your stop'}`
            : 'This trip has not reported yet'
        }
        accent={state.live ? 'text-primary' : undefined}
      />

      <Fact
        icon={MapPin}
        label="Bus is now"
        value={state.live ? state.atName || 'Between stops' : 'Waiting for a report'}
        detail={state.live ? agoText(vehicle) : 'Using the timetable'}
      />

      <Fact
        icon={Bus}
        label="Stops left"
        value={state.live ? `${state.remainingStops} of ${hops}` : `${hops} ahead`}
        detail={state.live ? `${state.remainingMinutes} min on the bus` : `about ${ride.minutes} min`}
      />

      <Fact
        icon={Flag}
        label="Get off at"
        value={alight?.name || 'Your stop'}
        detail={state.live ? `${state.remainingStops} stops away` : `${hops} stops away`}
      />

      <Fact
        icon={Footprints}
        label="Walk at the end"
        value={finalWalk ? `${finalWalk.metres} m · ${finalWalk.minutes} min` : 'At the destination'}
        detail={finalWalk?.to_name || 'Your destination'}
      />
    </div>
  );
}