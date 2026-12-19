import { useEffect, useMemo, useState } from 'react';
import { base44 } from '@/api/base44Client';

// The road each visible route drives, fetched once per route direction and kept
// for the session: a bus marker follows the street instead of cutting corners.
const cache = new Map();

export default function useBusShapes(vehicles, enabled) {
  const [shapes, setShapes] = useState({});

  const keys = useMemo(() => {
    const wanted = new Set();
    (Array.isArray(vehicles) ? vehicles : []).forEach((vehicle) => {
      if (!vehicle?.route_id) return;
      wanted.add(`${vehicle.route_id}|${vehicle.direction === '1' ? 1 : 0}`);
    });
    return [...wanted].sort();
  }, [vehicles]);

  const signature = keys.join(',');

  useEffect(() => {
    if (!enabled || !signature) return undefined;

    const missing = keys.filter((key) => !cache.has(key));
    if (!missing.length) {
      setShapes((current) => (Object.keys(current).length ? current : Object.fromEntries(cache)));
      return undefined;
    }

    let alive = true;
    base44.functions
      .invoke('etsLiveTransit', { action: 'busShapes', routes: missing.slice(0, 60) })
      .then(({ data }) => {
        const got = data?.shapes || {};
        missing.forEach((key) => cache.set(key, got[key] || null));
        if (alive) setShapes(Object.fromEntries(cache));
      })
      .catch(() => {
        // No geometry for these routes: the marker still moves, in a straight line.
        missing.forEach((key) => cache.set(key, null));
      });

    return () => {
      alive = false;
    };
  }, [signature, enabled]);

  return enabled ? shapes : {};
}