// Small helpers for the live Edmonton bus positions. A vehicle is identified by
// its own label, so a marker is moved instead of being drawn again on refresh.
export function busKey(vehicle) {
  return String(
    vehicle?.vehicle_label || vehicle?.trip_id || `${vehicle?.latitude},${vehicle?.longitude}`
  );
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