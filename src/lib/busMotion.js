// Geometry for a bus marker that travels the road between two GPS reports.
// Everything here works on [lat, lng] pairs, so it matches the shapes the
// schedule index serves and the points Google Maps draws.
const EARTH_R = 6371000;
const DEG_M = (Math.PI / 180) * EARTH_R;
const rad = (deg) => (deg * Math.PI) / 180;

// Metres between two [lat, lng] pairs, near enough over a few city blocks.
export function metersBetween(a, b) {
  const latRad = rad((a[0] + b[0]) / 2);
  const dy = (b[0] - a[0]) * DEG_M;
  const dx = (b[1] - a[1]) * DEG_M * Math.cos(latRad);
  return Math.sqrt(dx * dx + dy * dy);
}

export function pathLength(path) {
  if (!Array.isArray(path) || path.length < 2) return 0;
  let total = 0;
  for (let i = 1; i < path.length; i += 1) total += metersBetween(path[i - 1], path[i]);
  return total;
}

// Where a point falls on one segment: how far along it, and how far off it.
function projectOnSegment(point, a, b) {
  const latRad = rad((a[0] + b[0]) / 2);
  const cos = Math.cos(latRad);
  const ax = a[1] * cos;
  const ay = a[0];
  const dx = b[1] * cos - ax;
  const dy = b[0] - ay;
  const lenSq = dx * dx + dy * dy;
  const px = point.lng * cos;
  const py = point.lat;
  if (!lenSq) return { t: 0, offset: Math.hypot(px - ax, py - ay) * DEG_M };
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lenSq));
  const cx = ax + dx * t;
  const cy = ay + dy * t;
  return { t, offset: Math.hypot(px - cx, py - cy) * DEG_M };
}

// How far along a shape a point sits, and how far off the shape it is.
export function projectAlong(point, path) {
  let along = 0;
  let offset = Infinity;
  let run = 0;
  for (let i = 0; i < path.length - 1; i += 1) {
    const a = path[i];
    const b = path[i + 1];
    const segLen = metersBetween(a, b);
    const hit = projectOnSegment(point, a, b);
    if (hit.offset < offset) {
      offset = hit.offset;
      along = run + segLen * hit.t;
    }
    run += segLen;
  }
  return { along, offset };
}

// The direction of travel between two points, in degrees clockwise from north.
function bearingOf(a, b) {
  const dLat = rad(b[0] - a[0]);
  const dLng = rad(b[1] - a[1]);
  if (!dLat && !dLng) return null;
  return ((Math.atan2(dLng * Math.cos(rad(b[0])), dLat) * 180) / Math.PI + 360) % 360;
}

// The point that sits a given distance along a path, and the way it faces there.
export function pointAlong(path, distance) {
  if (!Array.isArray(path) || !path.length) return null;
  if (path.length === 1) return { lat: path[0][0], lng: path[0][1], bearing: null };
  let run = 0;
  for (let i = 0; i < path.length - 1; i += 1) {
    const a = path[i];
    const b = path[i + 1];
    const segLen = metersBetween(a, b);
    if (run + segLen >= distance || i === path.length - 2) {
      const t = segLen > 0 ? Math.min(1, Math.max(0, (distance - run) / segLen)) : 0;
      return {
        lat: a[0] + (b[0] - a[0]) * t,
        lng: a[1] + (b[1] - a[1]) * t,
        bearing: bearingOf(a, b),
      };
    }
    run += segLen;
  }
  const last = path[path.length - 1];
  return { lat: last[0], lng: last[1], bearing: null };
}

// The stretch of path between two distances along it. The shorter way round is
// taken, which is the way a bus actually drove between two reports, and the
// result is turned to run from the first distance to the second.
export function slicePath(path, fromAlong, toAlong) {
  const forward = toAlong >= fromAlong;
  const start = Math.min(fromAlong, toAlong);
  const end = Math.max(fromAlong, toAlong);
  const points = [];
  const head = pointAlong(path, start);
  if (head) points.push([head.lat, head.lng]);
  let run = 0;
  for (let i = 0; i < path.length - 1; i += 1) {
    run += metersBetween(path[i], path[i + 1]);
    if (run > start && run < end) points.push(path[i + 1]);
  }
  const tail = pointAlong(path, end);
  if (tail) points.push([tail.lat, tail.lng]);

  const unique = points.filter(
    (point, i) => i === 0 || point[0] !== points[i - 1][0] || point[1] !== points[i - 1][1]
  );
  if (unique.length < 2) return null;
  return forward ? unique : unique.reverse();
}

// The piece of road a bus covered between two reports, or null when the shape
// does not fit them, so the caller falls back to a straight line.
export function roadPath(shape, from, to) {
  if (!Array.isArray(shape) || shape.length < 2) return null;
  const a = projectAlong(from, shape);
  const b = projectAlong(to, shape);
  if (!Number.isFinite(a.along) || !Number.isFinite(b.along)) return null;
  // A report well off the line means this is the wrong shape for the trip.
  if (a.offset > 250 || b.offset > 250) return null;
  if (Math.abs(a.along - b.along) < 1) return null;

  const path = slicePath(shape, a.along, b.along);
  if (!path) return null;
  // A detour many times the straight distance is the shape looping, not the trip.
  const straight = metersBetween([from.lat, from.lng], [to.lat, to.lng]);
  if (pathLength(path) > straight * 3 + 400) return null;
  return path;
}