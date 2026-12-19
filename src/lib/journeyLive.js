// The live side of a planned journey: which bus is running a ride leg, which
// stop it has reached, and how long the next one is away. Nothing here invents a
// position: with no fresh report the leg stays on its scheduled stop.
import { distanceMeters } from '@/lib/geo';
import { reportedAgo } from '@/lib/etsLive';
import { clockLabel } from '@/lib/edmontonTime';

// A position older than this is not where the bus is any more.
export const STALE_S = 90;
// A city bus averages about this on an Edmonton arterial, used only to turn a
// distance into a rough minute count when the feed reports no speed.
const FALLBACK_MPS = 4;

function feedIsStale(feedAt) {
  if (!feedAt) return false;
  const age = (Date.now() - new Date(feedAt).getTime()) / 1000;
  return Number.isFinite(age) && age > STALE_S;
}

// The live vehicle running this leg, if the feed still has it: the exact trip
// when it is reporting, otherwise the one bus on the same route and direction.
export function findLiveVehicle(leg, vehicles, feedAt) {
  if (!leg || feedIsStale(feedAt)) return null;
  const fresh = (vehicle) => !Number.isFinite(vehicle.age_seconds) || vehicle.age_seconds <= STALE_S;
  const list = (vehicles || []).filter(fresh);
  const exact = leg.trip_id ? list.find((vehicle) => vehicle.trip_id === leg.trip_id) : null;
  if (exact) return exact;
  if (!leg.pattern) return null;
  const sameRoute = list.filter((vehicle) => `${vehicle.route_id}|${vehicle.direction}` === leg.pattern);
  return sameRoute.length === 1 ? sameRoute[0] : null;
}

// Which stop of the ride the bus is at or has just passed.
export function nearestStopIndex(stops, vehicle) {
  if (!vehicle) return -1;
  let index = -1;
  let best = Infinity;
  (stops || []).forEach((stop, position) => {
    if (!Number.isFinite(stop.lat) || !Number.isFinite(stop.lng)) return;
    const metres = distanceMeters({ lat: stop.lat, lng: stop.lng }, { lat: vehicle.latitude, lng: vehicle.longitude });
    if (metres < best) {
      best = metres;
      index = position;
    }
  });
  return index;
}

// "12s ago", "3 min ago", "just now": the age of the report itself.
export function agoText(t, vehicle) {
  const ago = reportedAgo(vehicle?.timestamp);
  if (!ago) return null;
  if (ago.unit === 'now') return t('journey.agoNow');
  if (ago.unit === 'seconds') return t('journey.agoSeconds', { n: ago.value });
  return t('journey.agoMinutes', { n: ago.value });
}

// A rough count of minutes to the next stop, from the distance and the speed the
// bus reports. Only ever an estimate, and null when there is nothing to go on.
export function minutesToStop(stop, vehicle) {
  if (!stop || !vehicle) return null;
  if (!Number.isFinite(stop.lat) || !Number.isFinite(vehicle.latitude)) return null;
  const metres = distanceMeters(
    { lat: stop.lat, lng: stop.lng },
    { lat: vehicle.latitude, lng: vehicle.longitude }
  );
  const speed = Number.isFinite(vehicle.speed) && vehicle.speed > 1 ? vehicle.speed : FALLBACK_MPS;
  return Math.max(1, Math.round(metres / speed / 60));
}

// Edmonton headsigns often carry the route number already ("901 Jasper Place",
// "056 Meadows"). The route pill beside it supplies the number, so it goes.
export function headsignLabel(leg) {
  const headsign = String(leg?.headsign || '').trim();
  if (!headsign) return '';
  const short = String(leg?.route_short || '').trim();
  const candidates = short ? [short, short.replace(/^0+(?=\d)/, '')] : [];
  for (const candidate of candidates) {
    if (!candidate) continue;
    const stripped = headsign.replace(new RegExp(`^${candidate.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*[-–—:]?\\s+`, 'i'), '').trim();
    if (stripped && stripped !== headsign) return stripped;
  }
  return headsign;
}

// "22:33" as seconds since midnight, for asking the schedule what leaves next.
export function clockSeconds(value) {
  const parts = String(value || '').split(':');
  if (parts.length < 2) return null;
  const hours = Number(parts[0]);
  const minutes = Number(parts[1]);
  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return null;
  return hours * 3600 + minutes * 60;
}

// Distance the way a rider reads it: metres close by, one decimal in kilometres.
export function formatDistance(metres) {
  const value = Number(metres);
  if (!Number.isFinite(value) || value <= 0) return '';
  if (value < 1000) return `${Math.round(value)} m`;
  return `${(value / 1000).toFixed(1)} km`;
}

// How many stops are still to ride after the one the bus is at.
export function stopsRemaining(stops, reached) {
  const total = (stops || []).length;
  if (!total) return 0;
  const at = Math.max(0, Math.min(total - 1, reached));
  return Math.max(0, total - 1 - at);
}

// The minutes left on the bus, read from the timetable's own time at the stop
// being ridden to. Wraps past midnight, so a late bus is never a negative count.
export function minutesToArrival(stops, nowSeconds) {
  const alight = stops?.[stops.length - 1];
  const target = clockSeconds(alight?.at);
  if (target === null || !Number.isFinite(nowSeconds)) return null;
  let diff = target - nowSeconds;
  if (diff < -6 * 3600) diff += 24 * 3600;
  return Math.max(0, Math.round(diff / 60));
}

// The arrival the live position implies: what is left on the bus plus the walk
// at the other end, counted from now rather than from the printed timetable.
export function estimatedArrival(stops, nowSeconds, walkMinutes = 0) {
  const left = minutesToArrival(stops, nowSeconds);
  if (left === null) return null;
  return clockLabel(nowSeconds + (left + (Number(walkMinutes) || 0)) * 60);
}