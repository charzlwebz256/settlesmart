import { useCallback, useEffect, useState } from 'react';
import { CONSENT_STATUS, answerConsent, getConsentStatus, writeLocalConsent } from '@/lib/consent';

// The three-state answer for one consent: pending, accepted or declined.
// A signed-out visitor can answer too, so a notice never traps them; the answer
// is then remembered on this device.
export function useConsent(type, sourcePage) {
  const [status, setStatus] = useState(CONSENT_STATUS.PENDING);
  const [record, setRecord] = useState(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    const result = await getConsentStatus(type);
    setStatus(result.status);
    setRecord(result.record);
    setLoading(false);
  }, [type]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const decide = useCallback(async (next) => {
    setStatus(next);
    writeLocalConsent(type, next);
    const saved = await answerConsent(type, next, sourcePage);
    if (saved) setRecord(saved);
    return saved;
  }, [type, sourcePage]);

  return {
    status,
    record,
    loading,
    pending: status === CONSENT_STATUS.PENDING,
    granted: status === CONSENT_STATUS.ACCEPTED,
    declined: status === CONSENT_STATUS.DECLINED,
    accept: () => decide(CONSENT_STATUS.ACCEPTED),
    decline: () => decide(CONSENT_STATUS.DECLINED),
    // "Change my mind" puts the question back on screen without erasing the answer.
    reopen: () => setStatus(CONSENT_STATUS.PENDING),
    refresh,
  };
}