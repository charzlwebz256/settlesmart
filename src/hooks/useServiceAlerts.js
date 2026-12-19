import { useCallback, useEffect, useRef, useState } from 'react';

// Which alerts this tab has already shown, so the same one is never repeated in
// a session, even across a reload of the transit page.
const STORE_KEY = 'settlesmart.alertsShown';

function readShown() {
  try {
    const raw = window.sessionStorage.getItem(STORE_KEY);
    return new Set(raw ? JSON.parse(raw) : []);
  } catch (_error) {
    return new Set();
  }
}

function alertKey(alert, index) {
  return alert?.id || `${alert?.header || ''}|${index}`;
}

/**
 * Shows the city's service alerts as a dialog: once when the transit page opens,
 * again when a planned journey runs through an affected route, and on demand from
 * the map's alerts button.
 */
export default function useServiceAlerts({ alerts = [], journeyRoutes = [] }) {
  const [open, setOpen] = useState(false);
  const [visible, setVisible] = useState([]);
  const shownRef = useRef(null);
  if (!shownRef.current) shownRef.current = readShown();
  const promptedRef = useRef(false);

  const remember = (list) => {
    list.forEach((alert, index) => shownRef.current.add(alertKey(alert, index)));
    try {
      window.sessionStorage.setItem(STORE_KEY, JSON.stringify([...shownRef.current]));
    } catch (_error) {
      // A browser that refuses storage still shows each alert once on this page.
    }
  };

  const reveal = (list) => {
    if (!list.length) return;
    remember(list);
    setVisible(list);
    setOpen(true);
  };

  // Once, as the page opens: every alert the person has not been shown yet.
  useEffect(() => {
    if (promptedRef.current || !alerts.length) return;
    promptedRef.current = true;
    reveal(alerts.filter((alert, index) => !shownRef.current.has(alertKey(alert, index))));
  }, [alerts]);

  // Again when the planned journey runs through a route the alert affects.
  useEffect(() => {
    if (!alerts.length || !journeyRoutes.length) return;
    const wanted = new Set(journeyRoutes.map(String));
    reveal(
      alerts.filter((alert, index) => {
        if (shownRef.current.has(alertKey(alert, index))) return false;
        return (alert.routes || []).some(
          (route) => wanted.has(String(route.id)) || wanted.has(String(route.short))
        );
      })
    );
  }, [alerts, journeyRoutes]);

  const openDialog = useCallback(() => {
    if (!alerts.length) return;
    setVisible(alerts);
    setOpen(true);
  }, [alerts]);

  return {
    open,
    alerts: visible,
    openDialog,
    close: () => setOpen(false),
  };
}