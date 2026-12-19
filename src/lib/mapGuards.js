// Coordinates reach the map from open-data feeds, stored records and typed
// addresses. One bad record must never take the whole map down, so every point
// is checked here before a map library ever sees it.

export function isValidLatLng(lat, lng) {
  return (
    typeof lat === 'number' &&
    typeof lng === 'number' &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

export function isValidPoint(point) {
  return Boolean(point) && isValidLatLng(point.lat, point.lng);
}

// A line is a list of [lat, lng] pairs. Bad points are dropped, not the whole
// line, and a line with fewer than two good points is not drawn at all.
export function validPath(points, minPoints = 2) {
  if (!Array.isArray(points)) return [];
  const kept = points.filter((pair) => Array.isArray(pair) && isValidLatLng(pair[0], pair[1]));
  return kept.length >= minPoints ? kept : [];
}