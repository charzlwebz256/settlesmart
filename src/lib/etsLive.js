// Small helpers for the live Edmonton bus positions. A vehicle is identified by
// its own label, so a marker is moved instead of being drawn again on refresh.
export function busKey(vehicle) {
  return String(
    vehicle?.vehicle_label || vehicle?.trip_id || `${vehicle?.latitude},${vehicle?.longitude}`
  );
}

// A bus that has not reported for this long is drawn faded, and one that has not
// reported for 90 seconds is dropped by the server altogether.
export const DIM_SECONDS = 30;

export function isDim(vehicle) {
  const age = vehicle?.age_seconds;
  return Number.isFinite(age) && age > DIM_SECONDS;
}

// What the marker itself says: the route number and where the bus is headed.
export function shortLabel(vehicle) {
  const route = vehicle?.route_short || vehicle?.route_id;
  const headsign = vehicle?.headsign;
  if (!route && !headsign) return 'Bus';
  if (!headsign) return String(route);
  return `${route} · ${headsign}`;
}

// GTFS reports metres per second.
export function speedKmh(vehicle) {
  return Number.isFinite(vehicle?.speed) ? Math.round(vehicle.speed * 3.6) : null;
}

// The direction a trip runs in, as riders see it on the destination sign.
export function directionLetter(vehicle) {
  if (vehicle?.direction === '0') return 'A';
  if (vehicle?.direction === '1') return 'B';
  return null;
}

const COMPASS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];

// The direction the bus is travelling, read from the bearing it reports.
export function compassPoint(bearing) {
  if (!Number.isFinite(bearing)) return null;
  const index = Math.round((((bearing % 360) + 360) % 360) / 45) % 8;
  return COMPASS[index];
}

// How long ago the vehicle last reported. The feed stamps its positions in
// epoch seconds, so that is what this takes.
export function reportedAgo(timestamp) {
  if (!Number.isFinite(timestamp)) return null;
  const seconds = Math.max(0, Math.round(Date.now() / 1000 - timestamp));
  if (seconds < 15) return { unit: 'now', value: 0 };
  if (seconds < 90) return { unit: 'seconds', value: seconds };
  return { unit: 'minutes', value: Math.round(seconds / 60) };
}