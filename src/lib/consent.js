import { base44 } from '@/api/base44Client';

// Bump this when the policy changes: every surface then asks again, because a
// consent only counts for the version it was given under.
export const POLICY_VERSION = '2026-12-19';

export const CONSENT_TYPES = {
  ACCOUNT_TERMS: 'account_terms',
  ONBOARDING_PROFILE: 'onboarding_profile',
  RESUME_PROCESSING: 'resume_processing',
  NEXA_AI: 'nexa_ai',
  JOB_TRACKER: 'job_tracker',
  MARKETING_EMAIL: 'marketing_email',
  EVENT_REMINDER: 'event_reminder',
};

const QUEUE_KEY = 'settlesmart.pendingConsent';

// Writes one consent for the signed-in person, unless the same consent is
// already active for this policy version.
export async function logConsent(type, sourcePage) {
  try {
    const me = await base44.auth.me();
    if (!me) return null;
    const rows = await base44.entities.ConsentLog.filter({
      created_by_id: me.id,
      consent_type: type,
      policy_version: POLICY_VERSION,
    });
    const active = (rows || []).find((row) => !row.revoked_at);
    if (active) return active;
    return await base44.entities.ConsentLog.create({
      user: me.id,
      consent_type: type,
      policy_version: POLICY_VERSION,
      granted_at: new Date().toISOString(),
      source_page: sourcePage || (typeof window !== 'undefined' ? window.location.pathname : ''),
    });
  } catch (_error) {
    return null;
  }
}

export async function withdrawConsent(id) {
  return base44.entities.ConsentLog.update(id, { revoked_at: new Date().toISOString() });
}

// The Google sign-up leaves the page before a session exists, so its consent is
// queued and written as soon as the person lands back signed in.
export function queueConsent(type, sourcePage) {
  try {
    const queued = JSON.parse(localStorage.getItem(QUEUE_KEY) || '[]');
    if (!queued.some((item) => item.type === type)) queued.push({ type, sourcePage });
    localStorage.setItem(QUEUE_KEY, JSON.stringify(queued));
  } catch (_error) {
    // Private mode: the consent is written on the next signed-in visit instead.
  }
}

export async function flushQueuedConsents() {
  let queued = [];
  try {
    queued = JSON.parse(localStorage.getItem(QUEUE_KEY) || '[]');
  } catch (_error) {
    return;
  }
  if (!queued.length) return;
  for (const item of queued) {
    const saved = await logConsent(item.type, item.sourcePage);
    // Still signed out: keep the queue for the next visit.
    if (!saved) return;
  }
  try {
    localStorage.removeItem(QUEUE_KEY);
  } catch (_error) {
    // Nothing to clear.
  }
}