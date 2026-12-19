import { useCallback, useEffect, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { logConsent, POLICY_VERSION } from '@/lib/consent';

// Whether the signed-in person has an active consent of this type. A signed-out
// visitor can still accept, so a notice never blocks the page for them; the
// acceptance then simply lasts for the visit.
export function useConsent(type, sourcePage) {
  const [granted, setGranted] = useState(false);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const me = await base44.auth.me();
      if (!me) {
        setGranted(false);
        return;
      }
      const rows = await base44.entities.ConsentLog.filter({
        created_by_id: me.id,
        consent_type: type,
        policy_version: POLICY_VERSION,
      });
      setGranted((rows || []).some((row) => !row.revoked_at));
    } catch (_error) {
      setGranted(false);
    } finally {
      setLoading(false);
    }
  }, [type]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const accept = useCallback(async () => {
    setGranted(true);
    return logConsent(type, sourcePage);
  }, [type, sourcePage]);

  return { granted, loading, accept, refresh, setGranted };
}