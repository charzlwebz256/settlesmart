import { useCallback, useEffect, useState } from 'react';
import { base44 } from '@/api/base44Client';

// Base44-managed Google connection, so no Google Cloud setup is needed
const CONNECTOR_ID = '6b25d9a8ca11d84405646843';

// Loads the signed-in visitor's own Google Calendar events and owns the
// connect / disconnect flow, so the Events page can put those events on the
// calendar itself and not only in the side panel.
export default function useMyGoogleCalendar() {
  const [loading, setLoading] = useState(true);
  const [connected, setConnected] = useState(false);
  const [events, setEvents] = useState([]);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState(null);

  const refresh = useCallback(async () => {
    try {
      const res = await base44.functions.invoke('fetchMyGoogleCalendar', {});
      setEvents(res.data?.events || []);
      setConnected(true);
      setError(null);
    } catch {
      setConnected(false);
      setEvents([]);
    }
  }, []);

  useEffect(() => {
    (async () => {
      const authed = await base44.auth.isAuthenticated();
      if (authed) await refresh();
      setLoading(false);
    })();
  }, [refresh]);

  const connect = async () => {
    try {
      setError(null);
      const url = await base44.connectors.connectAppUser(CONNECTOR_ID);
      const popup = window.open(url, '_blank');
      const timer = setInterval(() => {
        if (!popup || popup.closed) {
          clearInterval(timer);
          refresh();
        }
      }, 500);
    } catch (err) {
      setError(err?.message || 'Could not start Google authorization');
    }
  };

  const disconnect = async () => {
    try {
      setError(null);
      await base44.connectors.disconnectAppUser(CONNECTOR_ID);
      setConnected(false);
      setEvents([]);
    } catch (err) {
      setError(err?.message || 'Could not disconnect');
    }
  };

  const sync = async () => {
    setSyncing(true);
    await refresh();
    setSyncing(false);
  };

  return { loading, connected, events, syncing, error, connect, disconnect, sync };
}