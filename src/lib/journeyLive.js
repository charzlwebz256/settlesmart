// Where the bus running a journey leg is right now, read from the live feed, and
// what that means for the rider: the timetable's own times plus the delay the
// reported position reveals. No position is invented and no time is guessed: a
// bus is only claimed for a leg when the feed can actually support it.
import { clockLabel, edmontonNow } from '@/lib/edmontonTime';

const DAY_S = 24 * 60 * 60;
const HALF_DAY_S = DAY_S / 2;

// A position older than this is not where the bus is any more.
export const STALE_S = 90;

// A gap beyond this is a different service day, not a delay.
const MAX_DELAY_S = 60 * 60;

// How far off its own stop sequence a bus may sit and still be that leg's bus.
const MATCH_MAX_OFF_M = 300;

// One bus on the route and direction: within ten minutes of the timetable. With
// several, only the one actually sitting on this trip's own times counts, which
// no other run of the same route can be.
const LOOSE_WINDOW_S = 10 * 60;
const STRICT_WINDOW_S = 2 * 60;

// The pattern a vehicle is running: the direction the schedule or the geometry
// matched, falling back to the route and direction the feed itself reports.
function patternOf(vehicle) {
  if (vehicle?.pattern) return vehicle.pattern;
  if (!vehicle?.route_id || vehicle?.direction === null || vehicle?.direction === undefined) return null;
  return `${vehicle.route_id}|${vehicle.direction}`;
}

// Where a point sits against one stop-to-stop segment: the fraction along it, and
// how far off it the point is. Worked in metres around the segment's latitude.
function onSegment(a, b, point) {
  const latRef = (((a.lat + b.lat) / 2) * Math.PI) / 180;
  const mx = (degrees) => degrees * 111320 * Math.cos(latRef);
  const my = (degrees) => degrees * 110540;
  const bx = mx(b.lng - a.lng);
  const by = my(b.lat - a.lat);
  const px = mx(point.lng - a.lng);
  const py = my(point.lat - a.lat);
  const length2 = bx * bx + by * by;
  const raw = length2 > 0 ? (px * bx + py * by) / length2 : 0;
  const t = Math.max(0, Math.min(1, raw));
  const off = Math.hypot(px - t * bx, py - t * by);
  return { t, raw, off };
}

// The stop the bus has just left, how far it is towards the next one, and whether
// it has not reached the first stop of the ride yet. The segment it lies closest
// to is the one it is driving, so a bus between stops is placed on the road, not
// snapped to a stop.
export function locateOnRide(stops, vehicle) {
  const list = (stops || []).filter((stop) => Number.isFinite(stop?.lat) && Number.isFinite(stop?.lng));
  if (list.length === 0 || !vehicle) return null;
  if (list.length === 1) return { index: 0, t: 0, position: 0, off: 0, beforeStart: false };

  const point = { lat: vehicle.latitude, lng: vehicle.longitude };
  let best = null;
  for (let i = 0; i < list.length - 1; i += 1) {
    const { t, raw, off } = onSegment(list[i], list[i + 1], point);
    if (!best || off < best.off) best = { index: i, t, raw, off };
  }
  if (!best) return null;
  return {
    index: best.index,
    t: best.t,
    position: best.index + best.t,
    off: Math.round(best.off),
    beforeStart: best.index === 0 && best.raw < 0,
  };
}

// The timetable's own time at a point along the ride, taken from the scheduled
// seconds the journey carries for each stop.
function scheduledAt(stops, position) {
  const last = stops.length - 1;
  if (last < 1) return null;
  const i = Math.max(0, Math.min(last - 1, Math.floor(position)));
  const a = stops[i];
  const b = stops[i + 1];
  if (!Number.isFinite(a?.sec) || !Number.isFinite(b?.sec)) return null;
  return a.sec + (position - i) * (b.sec - a.sec);
}

// A live position measured against the trip's own timetable: how far along the
// ride it is, how far off the stops it sits, and the delay that gap is.
export function measureLeg(leg, vehicle) {
  const stops = Array.isArray(leg?.stops) ? leg.stops : [];
  if (!vehicle || stops.length < 2) return null;
  const located = locateOnRide(stops, vehicle);
  if (!located) return null;

  const last = stops.length - 1;
  const position = Math.max(0, Math.min(last, located.position));
  const expected = scheduledAt(stops, position);
  let delaySeconds = null;
  if (Number.isFinite(expected)) {
    const now = edmontonNow().seconds;
    const raw = (((now - expected + HALF_DAY_S) % DAY_S) + DAY_S) % DAY_S - HALF_DAY_S;
    if (Math.abs(raw) <= MAX_DELAY_S) delaySeconds = Math.round(raw);
  }
  return { ...located, position, delaySeconds };
}

// The live vehicle running this leg. The exact trip when the feed reports it;
// otherwise the one bus that is provably on this trip's own times. Anything
// ambiguous is left out rather than guessed.
export function liveForLeg(leg, vehicles, feedAt) {
  if (!leg) return null;
  if (feedAt) {
    const age = (Date.now() - new Date(feedAt).getTime()) / 1000;
    if (Number.isFinite(age) && age > STALE_S) return null;
  }
  const fresh = (vehicle) => !Number.isFinite(vehicle.age_seconds) || vehicle.age_seconds <= STALE_S;
  const list = (vehicles || []).filter(fresh);
  const exact = leg.trip_id ? list.find((vehicle) => vehicle.trip_id === leg.trip_id) : null;
  if (exact) return exact;
  if (!leg.pattern) return null;

  const candidates = list.filter((vehicle) => patternOf(vehicle) === leg.pattern);
  if (candidates.length === 0) return null;
  // Before the bus has reached the ride's first stop its delay is not knowable
  // from positions alone, so it is not claimed for the ride.
  const scored = [];
  candidates.forEach((vehicle) => {
    const measured = measureLeg(leg, vehicle);
    if (!measured || measured.beforeStart) return;
    if (measured.off > MATCH_MAX_OFF_M) return;
    if (measured.delaySeconds === null) {
      // No timetable on the leg to check against: only an unambiguous bus counts.
      if (candidates.length === 1) scored.push({ vehicle, score: 0, window: LOOSE_WINDOW_S });
      return;
    }
    const gap = Math.abs(measured.delaySeconds);
    const window = candidates.length === 1 ? LOOSE_WINDOW_S : STRICT_WINDOW_S;
    if (gap > window) return;
    scored.push({ vehicle, score: gap + measured.off / 10, window });
  });
  if (scored.length === 0) return null;
  scored.sort((a, b) => a.score - b.score);
  return scored[0].vehicle;
}

// A ride with no live bus: the timetable, exactly as planned.
function scheduledState(leg) {
  const stops = Array.isArray(leg?.stops) ? leg.stops : [];
  const hops = Number.isFinite(leg?.stop_count) ? leg.stop_count : Math.max(0, stops.length - 1);
  return {
    live: false,
    index: -1,
    fraction: 0,
    position: 0,
    remainingStops: hops,
    remainingMinutes: Number.isFinite(leg?.minutes) ? leg.minutes : 0,
    delayMinutes: null,
    etaLabel: null,
    etaSeconds: null,
    atName: null,
    nextName: null,
    offMetres: null,
  };
}

// How far along the ride the bus has got, and what that leaves the rider: the
// stops left, and an arrival built from the timetable plus the delay the live
// position shows. Without a live position the timetable stands on its own.
export function rideState(leg, vehicle) {
  const stops = Array.isArray(leg?.stops) ? leg.stops : [];
  const last = Math.max(0, stops.length - 1);
  const measured = vehicle ? measureLeg(leg, vehicle) : null;
  if (!measured || measured.beforeStart) return scheduledState(leg);

  const position = measured.position;
  const at = stops[Math.min(last, Math.floor(position))] || null;
  const next = stops[Math.min(last, Math.floor(position) + 1)] || null;
  const remainingStops = Math.max(0, last - Math.floor(position));

  const now = edmontonNow().seconds;
  const endSec = Number.isFinite(stops[last]?.sec) ? stops[last].sec : null;
  const delaySeconds = measured.delaySeconds;
  const etaSeconds = endSec !== null && delaySeconds !== null
    ? (((endSec + delaySeconds) % DAY_S) + DAY_S) % DAY_S
    : null;

  // On the bus time: measured to the arrival when the timetable and the live
  // position allow it, otherwise the planned minutes for the stops left.
  const perStop = last > 0 && Number.isFinite(leg?.minutes) ? leg.minutes / last : 0;
  const remainingMinutes = etaSeconds !== null
    ? Math.max(0, Math.round(((((etaSeconds - now + HALF_DAY_S) % DAY_S) + DAY_S) % DAY_S - HALF_DAY_S) / 60))
    : Math.max(0, Math.round(remainingStops * perStop));

  return {
    live: true,
    index: Math.min(last, Math.floor(position)),
    fraction: position - Math.floor(position),
    position,
    remainingStops,
    remainingMinutes,
    delayMinutes: delaySeconds === null ? null : Math.round(delaySeconds / 60),
    etaSeconds,
    etaLabel: etaSeconds === null ? null : clockLabel(etaSeconds),
    atName: at?.name || null,
    nextName: next?.name || null,
    offMetres: measured.off,
  };
}