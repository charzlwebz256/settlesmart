import { useRef } from 'react';
import { distanceMeters } from '@/lib/geo';

function clamp01(value) {
  return Math.max(0, Math.min(1, value));
}

// How far along the whole journey the rider is, from the first stop to the
// destination: the walk to the stop, the ride and the walk at the end, all in
// the route's own colour.
export default function JourneyProgressBar({ option, tracked, passenger, destination }) {
  const furthest = useRef(0);
  if (!option || !tracked) return null;

  const legs = Array.isArray(option.legs) ? option.legs : [];
  const segments = legs.filter((leg) => leg.kind === 'walk' || leg.kind === 'ride');
  const total = segments.reduce((sum, leg) => sum + (Number(leg.minutes) || 0), 0) || 1;

  const rideAt = segments.findIndex((leg) => leg.kind === 'ride');
  const beforeRide = segments
    .slice(0, Math.max(0, rideAt))
    .reduce((sum, leg) => sum + (Number(leg.minutes) || 0), 0);
  const rideMinutes = Number(segments[rideAt]?.minutes) || 0;

  const firstWalk = legs[0]?.kind === 'walk' ? legs[0] : null;
  const lastLeg = legs[legs.length - 1];
  const finalWalk = lastLeg?.kind === 'walk' && lastLeg !== firstWalk ? lastLeg : null;

  const stops = Array.isArray(tracked.ride?.stops) ? tracked.ride.stops : [];
  const hopCount = Math.max(1, stops.length - 1);
  const live = Boolean(tracked.state?.live);
  const remainingStops = live ? tracked.state.remainingStops : hopCount;
  const passedStops = Math.max(0, hopCount - remainingStops);

  const riding =
    tracked.phase === 'riding' || tracked.phase === 'get-off' || tracked.phase === 'get-off-now';
  const toDestination = passenger && destination ? distanceMeters(passenger, destination) : null;
  const finalMetres = Number(finalWalk?.metres) || 0;

  let done = 0;
  if (riding) {
    const along = live ? clamp01(tracked.state.position / hopCount) : 0;
    done = beforeRide + rideMinutes * along;
    // Off the bus at the last stop: the walk to the door is the journey now.
    if (finalWalk && live && remainingStops === 0 && toDestination !== null) {
      const walked = finalMetres > 0 ? clamp01(1 - toDestination / finalMetres) : 0;
      done += (Number(finalWalk.minutes) || 0) * walked;
    }
  } else if (
    finalWalk &&
    toDestination !== null &&
    tracked.toBoard !== null &&
    toDestination < tracked.toBoard
  ) {
    const walked = finalMetres > 0 ? clamp01(1 - toDestination / finalMetres) : 0;
    done = beforeRide + rideMinutes + (Number(finalWalk.minutes) || 0) * walked;
  } else {
    const walkMetres = Number(firstWalk?.metres) || 0;
    const walked =
      tracked.toBoard !== null && walkMetres > 0 ? clamp01(1 - tracked.toBoard / walkMetres) : 0;
    done = beforeRide * walked;
  }

  // A fix that drops out must not push the bar backwards.
  const percent = Math.max(furthest.current, clamp01(done / total) * 100);
  furthest.current = percent;

  const color = tracked.board?.route_color || tracked.ride?.route_color || '#0f766e';
  const minutesLeft = live && riding ? tracked.state.remainingMinutes : rideMinutes;

  return (
    <div className="mb-3">
      <div className="relative h-1.5 rounded-full bg-muted">
        <div
          className="absolute inset-y-0 left-0 rounded-full transition-[width] duration-700 ease-out"
          style={{ width: `${percent}%`, backgroundColor: color }}
        />
        <span
          className="absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-card shadow"
          style={{ left: `${Math.min(99, Math.max(1, percent))}%`, backgroundColor: color }}
          aria-hidden="true"
        />
      </div>
      <div className="mt-1.5 flex items-center justify-between gap-2 text-[13px] leading-snug text-muted-foreground">
        <span>
          {passedStops} of {hopCount} stops
        </span>
        <span>{remainingStops === 0 ? 'Your stop' : `${minutesLeft} min to your stop`}</span>
      </div>
    </div>
  );
}