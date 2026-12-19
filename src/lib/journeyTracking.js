// A journey being followed: where the rider is, where their bus is, and what the
// next thing to do is. Everything comes from the live feed and the rider's own
// position, so nothing is assumed.
import { distanceMeters } from '@/lib/geo';
import { liveForLeg, rideState } from '@/lib/journeyLive';

// Close enough to the stop to count as being there.
const AT_STOP_M = 150;
// How near the bus has to be before the boarding alert is worth showing.
const BUS_NEAR_STOP_M = 500;
// The rider is on the bus when they are with it.
const WITH_BUS_M = 200;
// A rider fix older than this means GPS has dropped out: the last position stays
// on screen, but nothing is claimed from it.
const FIX_STALE_MS = 25000;

export function trackingState({ option, vehicles, feedAt, passenger, fixAt }) {
  const legs = Array.isArray(option?.legs) ? option.legs : [];
  const board = legs.find((leg) => leg.kind === 'board');
  const ride = legs.find((leg) => leg.kind === 'ride');
  if (!board || !ride) return null;

  const vehicle = liveForLeg(ride, vehicles, feedAt);
  const state = rideState(ride, vehicle);
  const stops = Array.isArray(ride.stops) ? ride.stops : [];
  const alight = stops[stops.length - 1] || null;
  const lastLeg = legs[legs.length - 1];
  const lastWalk = lastLeg?.kind === 'walk' ? lastLeg : null;

  const toBoard = passenger && board.stop ? distanceMeters(passenger, board.stop) : null;
  const toBus = passenger && vehicle
    ? distanceMeters(passenger, { lat: vehicle.latitude, lng: vehicle.longitude })
    : null;
  const busToBoard = vehicle && board.stop
    ? distanceMeters({ lat: vehicle.latitude, lng: vehicle.longitude }, board.stop)
    : null;

  // An interrupted signal is a state of its own: the journey is still followed,
  // but the rider's own position is no longer known.
  const gpsStale = Boolean(fixAt && Date.now() - fixAt > FIX_STALE_MS);

  // On the bus means: the bus has pulled out of the boarding stop and the rider
  // is travelling with it.
  const riding = Boolean(state.live && state.position > 0.2 && toBus !== null && toBus <= WITH_BUS_M);

  let phase = 'to-stop';
  if (toBoard !== null && toBoard <= AT_STOP_M) phase = 'at-stop';
  if (riding) phase = 'riding';
  if (riding && state.remainingStops <= 1) phase = 'get-off';
  if (riding && state.remainingStops === 0) phase = 'get-off-now';

  let alert = null;
  if (phase === 'at-stop' && busToBoard !== null && busToBoard <= BUS_NEAR_STOP_M) {
    alert = {
      kind: `boarding-${ride.trip_id || ride.pattern}`,
      title: `Bus ${board.route_short} is approaching`,
      detail: `Board at ${board.stop?.name || 'your stop'}`,
    };
  }
  if (phase === 'get-off') {
    alert = {
      kind: `get-off-next-${alight?.id || alight?.name}`,
      title: 'Your stop is next',
      detail: `Get off at ${alight?.name || 'your stop'}`,
    };
  }
  if (phase === 'get-off-now') {
    alert = {
      kind: `get-off-now-${alight?.id || alight?.name}`,
      title: 'Get off now',
      detail: alight?.name || 'your stop',
    };
  }

  // An alert built on a position that is no longer known would be wrong.
  if (gpsStale) alert = null;

  const progress = stops.length > 1 && state.live
    ? Math.max(0, Math.min(100, (state.position / (stops.length - 1)) * 100))
    : 0;

  return {
    board,
    ride,
    vehicle,
    state,
    alight,
    lastWalk,
    toBoard,
    toBus,
    busToBoard,
    phase,
    alert,
    progress,
    gpsStale,
  };
}