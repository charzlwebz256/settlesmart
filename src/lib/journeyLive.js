// Where the bus running a journey leg is right now, read from the live feed.
import { distanceMeters } from '@/lib/geo';

// A position older than this is not where the bus is any more.
export const STALE_S = 90;

// The live vehicle running this leg, if the feed still has it: the exact trip
// when it is reporting, otherwise the one bus on the same route and direction.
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
  const sameRoute = list.filter((vehicle) => `${vehicle.route_id}|${vehicle.direction}` === leg.pattern);
  return sameRoute.length === 1 ? sameRoute[0] : null;
}

// Which stop of the ride the bus is nearest to.
export function nearestStopIndex(stops, vehicle) {
  let index = -1;
  let best = Infinity;
  (stops || []).forEach((stop, position) => {
    if (!Number.isFinite(stop.lat) || !Number.isFinite(stop.lng)) return;
    const metres = distanceMeters(
      { lat: stop.lat, lng: stop.lng },
      { lat: vehicle.latitude, lng: vehicle.longitude }
    );
    if (metres < best) {
      best = metres;
      index = position;
    }
  });
  return index;
}

// How far along the ride the bus has got: the stop it has just passed, how much
// of the way it is to the next one, and what that leaves the rider.
export function rideState(leg, vehicle) {
  const stops = Array.isArray(leg?.stops) ? leg.stops : [];
  const last = Math.max(0, stops.length - 1);
  const perStop = last > 0 && Number.isFinite(leg?.minutes) ? leg.minutes / last : 0;

  if (!vehicle) {
    return {
      live: false,
      index: -1,
      fraction: 0,
      position: 0,
      remainingStops: Number.isFinite(leg?.stop_count) ? leg.stop_count : last,
      remainingMinutes: Number.isFinite(leg?.minutes) ? leg.minutes : 0,
      atName: null,
    };
  }

  const index = nearestStopIndex(stops, vehicle);
  const next = Math.min(last, index + 1);
  const here = stops[index];
  const there = stops[next];

  // The marker sits between the two stops, in proportion to the distance left.
  let fraction = 0;
  if (here && there && index >= 0 && index !== next) {
    const behind = distanceMeters(
      { lat: here.lat, lng: here.lng },
      { lat: vehicle.latitude, lng: vehicle.longitude }
    );
    const ahead = distanceMeters(
      { lat: vehicle.latitude, lng: vehicle.longitude },
      { lat: there.lat, lng: there.lng }
    );
    if (behind + ahead > 0) fraction = Math.max(0, Math.min(1, behind / (behind + ahead)));
  }

  const remainingStops = Math.max(0, last - index);
  return {
    live: true,
    index,
    fraction,
    position: index + fraction,
    remainingStops,
    remainingMinutes: Math.max(0, Math.round(remainingStops * perStop)),
    atName: here?.name || null,
  };
}