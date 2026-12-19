import { useCallback, useEffect, useRef, useState } from 'react';
import { base44 } from '@/api/base44Client';

// Live bus positions come from the backend function, which caches the decoded
// feed for 20 seconds and never throws a feed failure at the page.
// A journey being followed needs a fresher picture than an idle map, so it asks
// twice as often. The feed itself only updates every 30 seconds, so neither
// rate is allowed to go below the journey cadence.
const IDLE_MS = 30 * 1000;
const RUNNING_MS = 15 * 1000;

const EMPTY = {
  vehicles: [],
  alerts: [],
  fetchedAt: null,
  live: false,
  unavailable: false,
  area: null,
  indexReady: false,
};

export default function useEtsLiveTransit(enabled, options = {}) {
  const running = Boolean(options.running);
  const [state, setState] = useState(EMPTY);
  const inFlight = useRef(false);

  const load = useCallback(async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    try {
      const { data } = await base44.functions.invoke('etsLiveTransit', {});
      const live = Boolean(data?.live);
      setState({
        vehicles: Array.isArray(data?.vehicles) ? data.vehicles : [],
        alerts: Array.isArray(data?.alerts) ? data.alerts : [],
        fetchedAt: data?.fetched_at || null,
        live,
        unavailable: !live,
        area: Array.isArray(data?.area) ? data.area : null,
        indexReady: Boolean(data?.index_ready),
      });
    } catch (_error) {
      // A quiet line, never a spinner or an error state.
      setState({ ...EMPTY, unavailable: true });
    } finally {
      inFlight.current = false;
    }
  }, []);

  useEffect(() => {
    if (!enabled) {
      setState(EMPTY);
      return undefined;
    }

    let timer = null;
    const period = running ? RUNNING_MS : IDLE_MS;
    const start = () => {
      if (timer) return;
      load();
      timer = setInterval(load, period);
    };
    const stop = () => {
      if (!timer) return;
      clearInterval(timer);
      timer = null;
    };
    // Nothing is fetched while the tab is hidden, and the map catches up the
    // moment it is back.
    const onVisibility = () => {
      if (document.visibilityState === 'visible') start();
      else stop();
    };

    if (document.visibilityState === 'visible') start();
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      stop();
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [enabled, load, running]);

  // The same call is exposed so a screen can ask for one fresh reading at a
  // moment that matters (a journey starting) instead of polling faster.
  return { ...state, refresh: load };
}