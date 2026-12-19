import { useMemo } from 'react';
import { distanceMeters } from '@/lib/geo';

// The three search radii offered on the map, smallest first.
export const BUS_RADII = [
  { metres: 500, label: '500 m' },
  { metres: 1000, label: '1 km' },
  { metres: 2000, label: '2 km' },
];

export const DEFAULT_BUS_RADIUS = 500;

// A readable number of markers: past this the map becomes a clump again.
const MAX_MARKERS = 20;

// Only the buses around the rider: inside the chosen radius, nearest first, and
// never more than 20 markers. The whole city feed is never drawn.
export default function useNearbyBuses(vehicles, center, radius) {
  const lat = center?.lat;
  const lng = center?.lng;

  return useMemo(() => {
    const empty = { buses: [], count: 0, widened: false, shownRadius: radius };
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return empty;

    const measured = (Array.isArray(vehicles) ? vehicles : [])
      .filter((vehicle) => Number.isFinite(vehicle?.latitude) && Number.isFinite(vehicle?.longitude))
      .map((vehicle) => ({
        vehicle,
        metres: distanceMeters({ lat, lng }, { lat: vehicle.latitude, lng: vehicle.longitude }),
      }))
      .filter((row) => Number.isFinite(row.metres));

    const inside = (limit) => measured.filter((row) => row.metres <= limit);

    // Nothing at all within a kilometre of the default radius: widen once to two,
    // and say so.
    const widened = radius === DEFAULT_BUS_RADIUS && inside(1000).length === 0 && inside(2000).length > 0;
    const shownRadius = widened ? 2000 : radius;
    const matched = inside(shownRadius).sort((a, b) => a.metres - b.metres);

    return {
      buses: matched.slice(0, MAX_MARKERS).map((row) => row.vehicle),
      count: matched.length,
      widened,
      shownRadius,
    };
  }, [vehicles, lat, lng, radius]);
}