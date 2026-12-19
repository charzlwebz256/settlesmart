// How a live bus travels between two GPS reports. The feed reports a position
// about every 30 seconds, so the marker glides the whole way instead of sitting
// still and then jumping.
import { metersBetween, pathLength, pointAlong, roadPath } from '@/lib/busMotion';

// A bus that moved less than this is parked: no jitter, no direction change.
export const STILL_METRES = 3;
// A report this far from the last one is a new position, not a drive.
export const JUMP_METRES = 600;
// Nothing on a city street travels faster than this, so a bad fix cannot fly.
const MAX_SPEED_MPS = 25;
const MIN_MS = 1500;
const MAX_MS = 45000;
// Heading eases towards the reported one, so a wobbly fix cannot spin the arrow.
const EASE = 0.16;
const DEADBAND = 0.4;

const rad = (deg) => (deg * Math.PI) / 180;

// The way one point faces from another, in degrees clockwise from north.
export function bearingBetween(from, to) {
  const dLat = rad(to.lat - from.lat);
  const dLng = rad(to.lng - from.lng);
  if (!dLat && !dLng) return null;
  const y = Math.sin(dLng) * Math.cos(rad(to.lat));
  const x =
    Math.cos(rad(from.lat)) * Math.sin(rad(to.lat)) -
    Math.sin(rad(from.lat)) * Math.cos(rad(to.lat)) * Math.cos(dLng);
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

// The shortest signed turn from one heading to another, so an arrow never spins
// the long way round.
export function shortestTurn(from, to) {
  const delta = (((to - from) % 360) + 360) % 360;
  return delta > 180 ? delta - 360 : delta;
}

/**
 * Plans the move from where the bus looks right now to its newest report. The
 * start point is the animated position, never the last report, so a new sample
 * retargets the running animation instead of snapping it back.
 */
export function planTravel(previous, { from, target, vehicle, shape, now, elapsedMs }) {
  const reported = Number.isFinite(vehicle?.bearing) ? vehicle.bearing : null;
  const move = {
    path: null,
    length: 0,
    startedAt: now,
    duration: 0,
    lat: target.lat,
    lng: target.lng,
    heading: reported ?? previous?.heading ?? null,
  };

  const straight = metersBetween([from.lat, from.lng], [target.lat, target.lng]);
  // Parked, or barely moved: the bus sits at its report and keeps the way it is
  // already facing, so a wobbling fix at a red light never spins the arrow.
  if (!(straight > STILL_METRES)) {
    move.heading = previous?.heading ?? reported ?? move.heading;
    return move;
  }
  // A missed update is a new position, not a journey across the city.
  if (straight > JUMP_METRES) {
    move.heading = reported ?? bearingBetween(from, target) ?? move.heading;
    return move;
  }

  const path = roadPath(shape, from, target) || [
    [from.lat, from.lng],
    [target.lat, target.lng],
  ];
  const length = pathLength(path);
  if (!(length > 0)) return move;

  const speed = Number.isFinite(vehicle?.speed) && vehicle.speed > 1 ? vehicle.speed : 8;
  // The arrow should land on the new report just as the next one is due, so the
  // glide lasts the whole reporting interval instead of finishing early. It never
  // runs faster than a bus can drive, so a bad fix cannot send it flying.
  const floor = (length / Math.min(speed, MAX_SPEED_MPS)) * 1000;
  const expected = Number.isFinite(elapsedMs) && elapsedMs > 0 ? elapsedMs : 0;
  const duration = Math.min(MAX_MS, Math.max(MIN_MS, floor, expected));

  return {
    ...move,
    path,
    length,
    duration,
    startedAt: now,
    heading: reported ?? bearingBetween(from, target) ?? previous?.heading ?? null,
  };
}

// Where the bus looks at this moment, between its last report and its new one.
export function travelAt(move, now) {
  if (!move) return null;
  if (!move.path || !move.duration) return { lat: move.lat, lng: move.lng, progress: 0 };
  const progress = Math.min(1, Math.max(0, (now - move.startedAt) / move.duration));
  const point = pointAlong(move.path, move.length * progress);
  if (!point) return { lat: move.lat, lng: move.lng, progress };
  return { lat: point.lat, lng: point.lng, progress, bearing: point.bearing };
}

// One frame of rotation: the shortest way round, eased, so a wobbling fix reads
// as a turn and never as a spin.
export function turnTowards(current, target, dtMs) {
  const from = Number.isFinite(current) ? current : 0;
  if (!Number.isFinite(target)) return from;
  const delta = shortestTurn(from, target);
  if (Math.abs(delta) < DEADBAND) return target;
  const step = 1 - Math.pow(1 - EASE, Math.max(1, dtMs) / 16.67);
  return (from + delta * step + 360) % 360;
}