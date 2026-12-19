import { useEffect, useState } from 'react';
import { base44 } from '@/api/base44Client';

// The road a ride actually drives: its stops, routed along the streets between
// them by the backend, so the bus marker never cuts across a block. Fetched once
// per ride and kept for the life of the journey.
export default function useRidePath(leg) {
  const [state, setState] = useState({ path: [], loading: false });
  const stops = leg?.stops || [];
  const key =
    leg && stops.length > 1
      ? `${leg.pattern || ''}|${stops[0].id || `${stops[0].lat},${stops[0].lng}`}|${
          stops[stops.length - 1].id || `${stops[stops.length - 1].lat},${stops[stops.length - 1].lng}`
        }|${stops.length}`
      : null;

  useEffect(() => {
    if (!key) {
      setState({ path: [], loading: false });
      return undefined;
    }
    let alive = true;
    setState({ path: [], loading: true });
    base44.functions
      .invoke('etsLiveTransit', {
        action: 'ride_path',
        points: stops.map((stop) => [stop.lat, stop.lng]),
      })
      .then(({ data }) => {
        if (!alive) return;
        setState({ path: Array.isArray(data?.path) ? data.path : [], loading: false });
      })
      .catch(() => {
        if (alive) setState({ path: [], loading: false });
      });
    return () => {
      alive = false;
    };
  }, [key]);

  return state;
}