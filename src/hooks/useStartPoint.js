import { useCallback, useEffect, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { readStartPoint, writeStartPoint } from '@/lib/startPoint';

// The saved start point: read from this device first, then from the profile so
// it follows the person to a new device. It is never detected automatically, and
// nothing here asks for the device location.
export default function useStartPoint() {
  const [start, setStart] = useState(() => readStartPoint());
  const [startReady, setStartReady] = useState(() => Boolean(readStartPoint()));

  useEffect(() => {
    if (start) return undefined;
    let alive = true;
    // One record is all this needs: the person's own profile.
    base44.entities.UserProfile.list({ limit: 1 })
      .then((page) => {
        if (!alive) return;
        const profile = page?.items?.[0];
        if (!profile) return;
        if (!Number.isFinite(profile.home_lat) || !Number.isFinite(profile.home_lng)) return;
        const next = {
          name: profile.home_address || profile.city || 'Home',
          address: profile.home_address || [profile.city, profile.province].filter(Boolean).join(', '),
          lat: profile.home_lat,
          lng: profile.home_lng,
        };
        writeStartPoint(next);
        setStart(next);
      })
      .catch(() => null)
      .finally(() => {
        if (alive) setStartReady(true);
      });
    return () => {
      alive = false;
    };
  }, [start]);

  const save = useCallback(async (next) => {
    writeStartPoint(next);
    setStart(next);
    setStartReady(true);
    try {
      const { items } = await base44.entities.UserProfile.list({ limit: 1 });
      const profile = items?.[0];
      if (!profile) return;
      await base44.entities.UserProfile.update(profile.id, {
        home_address: next.address || next.name,
        home_lat: next.lat,
        home_lng: next.lng,
      });
    } catch (_error) {
      // Signed out: the copy on this device is the whole record.
    }
  }, []);

  return { start, startReady, save };
}