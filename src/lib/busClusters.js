import { distanceMeters } from '@/lib/geo';
import { busKey, isDim } from '@/lib/etsLive';

// Buses on the same route, in the same direction, sitting this close together are
// drawn as one marker with a count instead of a pile of overlapping glyphs.
export const CLUSTER_METRES = 250;

const EMPTY = new Set();

function groupOf(vehicle) {
  const route = String(vehicle?.route_id || vehicle?.route_short || 'route');
  const direction = vehicle?.direction === '1' ? '1' : vehicle?.direction === '0' ? '0' : '?';
  return `${route}|${direction}`;
}

function labelOf(vehicle) {
  return String(vehicle?.route_short || vehicle?.route_id || 'Bus').slice(0, 4);
}

// One bus, drawn as itself.
function single(vehicle) {
  return {
    key: busKey(vehicle),
    merged: false,
    count: 1,
    lat: vehicle.latitude,
    lng: vehicle.longitude,
    color: vehicle?.route_color || '#0f766e',
    dim: isDim(vehicle),
    label: labelOf(vehicle),
    vehicles: [vehicle],
    vehicle,
  };
}

/**
 * Turns the visible buses into map markers: one per vehicle, or one counted
 * marker per group of buses on the same route and direction that sit together.
 * `expanded` holds the groups the rider opened, and `keepSeparate` is a bus that
 * must always be drawn on its own (the one being followed).
 */
export function clusterVehicles(vehicles, options = {}) {
  const expanded = options.expanded || EMPTY;
  const keepSeparate = options.keepSeparate || null;

  const list = (Array.isArray(vehicles) ? vehicles : []).filter(
    (vehicle) => Number.isFinite(vehicle?.latitude) && Number.isFinite(vehicle?.longitude)
  );

  const groups = new Map();
  list.forEach((vehicle) => {
    const key = groupOf(vehicle);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(vehicle);
  });

  const clusters = [];
  groups.forEach((members, groupKey) => {
    const remaining = members.slice();
    while (remaining.length) {
      const anchor = remaining.shift();
      const near = [anchor];
      const anchorKey = busKey(anchor);
      const anchorFixed = anchorKey === keepSeparate || expanded.has(anchorKey);

      if (!anchorFixed) {
        for (let i = remaining.length - 1; i >= 0; i -= 1) {
          const other = remaining[i];
          const otherKey = busKey(other);
          if (otherKey === keepSeparate || expanded.has(otherKey)) continue;
          const metres = distanceMeters(
            { lat: anchor.latitude, lng: anchor.longitude },
            { lat: other.latitude, lng: other.longitude }
          );
          if (Number.isFinite(metres) && metres <= CLUSTER_METRES) {
            near.push(other);
            remaining.splice(i, 1);
          }
        }
      }

      if (near.length < 2) {
        clusters.push(single(anchor));
        continue;
      }

      // Keyed by the buses it holds, so opening it stays open while they are there.
      const key = `${groupKey}|${near.map(busKey).sort().join(',')}`;
      if (expanded.has(key)) {
        near.forEach((vehicle) => clusters.push(single(vehicle)));
        continue;
      }

      clusters.push({
        key,
        merged: true,
        count: near.length,
        lat: near.reduce((sum, vehicle) => sum + vehicle.latitude, 0) / near.length,
        lng: near.reduce((sum, vehicle) => sum + vehicle.longitude, 0) / near.length,
        color: anchor?.route_color || '#0f766e',
        dim: near.every(isDim),
        label: labelOf(anchor),
        vehicles: near,
        vehicle: anchor,
      });
    }
  });

  return clusters;
}