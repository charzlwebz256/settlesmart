import { bearingBetween, distanceMeters } from '@/lib/geo';

// A polyline turned into measurable ground: cumulative metres along the road, so
// a live bus can be placed at the exact point along the street it reported from.
export function buildPath(points) {
  const list = (Array.isArray(points) ? points : [])
    .map((pair) => (Array.isArray(pair) ? { lat: pair[0], lng: pair[1] } : pair))
    .filter((point) => Number.isFinite(point?.lat) && Number.isFinite(point?.lng));
  if (list.length < 2) return null;
  const cum = [0];
  for (let i = 1; i < list.length; i += 1) {
    cum.push(cum[i - 1] + distanceMeters(list[i - 1], list[i]));
  }
  const total = cum[cum.length - 1];
  if (!Number.isFinite(total) || total <= 0) return null;
  return { points: list, cum, total };
}

// How far along the road a reported position sits, measured to the closest point
// on the line, so a bus beside the road is still drawn on it.
export function distanceAlong(path, point) {
  if (!path || !Number.isFinite(point?.lat) || !Number.isFinite(point?.lng)) return 0;
  let best = { along: 0, offset: Infinity };
  for (let i = 0; i < path.points.length - 1; i += 1) {
    const a = path.points[i];
    const b = path.points[i + 1];
    const dx = b.lng - a.lng;
    const dy = b.lat - a.lat;
    const lengthSq = dx * dx + dy * dy;
    const t = lengthSq > 0 ? Math.min(1, Math.max(0, ((point.lng - a.lng) * dx + (point.lat - a.lat) * dy) / lengthSq)) : 0;
    const projected = { lat: a.lat + dy * t, lng: a.lng + dx * t };
    const offset = distanceMeters(point, projected);
    if (offset < best.offset) {
      best = { along: path.cum[i] + (path.cum[i + 1] - path.cum[i]) * t, offset };
    }
  }
  return best.along;
}

// The point, and the direction of travel there, at a distance along the road.
export function pointAlong(path, metres) {
  if (!path) return null;
  const target = Math.min(path.total, Math.max(0, Number(metres) || 0));
  let index = 0;
  while (index < path.cum.length - 2 && path.cum[index + 1] < target) index += 1;
  const a = path.points[index];
  const b = path.points[index + 1];
  const segment = path.cum[index + 1] - path.cum[index];
  const t = segment > 0 ? (target - path.cum[index]) / segment : 0;
  return {
    lat: a.lat + (b.lat - a.lat) * t,
    lng: a.lng + (b.lng - a.lng) * t,
    bearing: bearingBetween(a, b),
  };
}

// The road still to drive between two distances along the path, so a redrawn
// route never leaves the street it belongs to.
export function pathBetween(path, fromMetres, toMetres) {
  if (!path) return [];
  const from = Math.min(path.total, Math.max(0, fromMetres));
  const to = Math.min(path.total, Math.max(0, toMetres));
  if (to <= from) return [];
  const out = [pointAlong(path, from)];
  for (let i = 0; i < path.cum.length; i += 1) {
    if (path.cum[i] > from && path.cum[i] < to) out.push(path.points[i]);
  }
  out.push(pointAlong(path, to));
  return out.filter(Boolean).map((point) => [point.lat, point.lng]);
}