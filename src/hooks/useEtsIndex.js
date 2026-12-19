import { useEffect, useState } from 'react';
import { base44 } from '@/api/base44Client';

// The stops and the route shapes come from the daily schedule index, which the
// live function keeps server-side. Each is fetched only when the rider asks for
// it, never on a timer.
export function useEtsStops(enabled) {
  const [state, setState] = useState({ stops: [], loading: false });

  useEffect(() => {
    if (!enabled) {
      setState({ stops: [], loading: false });
      return undefined;
    }

    let alive = true;
    setState({ stops: [], loading: true });
    base44.functions
      .invoke('etsLiveTransit', { action: 'stops' })
      .then(({ data }) => {
        if (!alive) return;
        const rows = Array.isArray(data?.stops) ? data.stops : [];
        setState({
          stops: rows.map(([id, name, lat, lng]) => ({ id, name, lat, lng })),
          loading: false,
        });
      })
      .catch(() => {
        if (alive) setState({ stops: [], loading: false });
      });

    return () => {
      alive = false;
    };
  }, [enabled]);

  return state;
}

export function useEtsRouteShape(routeId) {
  const [state, setState] = useState({ shape: [], loading: false });

  useEffect(() => {
    if (!routeId) {
      setState({ shape: [], loading: false });
      return undefined;
    }

    let alive = true;
    setState({ shape: [], loading: true });
    base44.functions
      .invoke('etsLiveTransit', { action: 'route', route_id: routeId })
      .then(({ data }) => {
        if (!alive) return;
        setState({ shape: Array.isArray(data?.shape) ? data.shape : [], loading: false });
      })
      .catch(() => {
        if (alive) setState({ shape: [], loading: false });
      });

    return () => {
      alive = false;
    };
  }, [routeId]);

  return state;
}