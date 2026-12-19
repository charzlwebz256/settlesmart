import { base44 } from '@/api/base44Client';

// Bump this when the policy changes: every surface then asks again, because an
// answer only counts for the version it was given under.
export const POLICY_VERSION = '2026-12-19';

export const CONSENT_STATUS = {
  PENDING: 'pending',
  ACCEPTED: 'accepted',
  DECLINED: 'declined',
};

export const CONSENT_TYPES = {
  ACCOUNT_TERMS: 'account_terms',
  ONBOARDING_PROFILE: 'onboarding_profile',
  NEXA_AI: 'nexa_ai',
  RESUME_STORAGE: 'resume_storage',
  RESUME_AI: 'resume_ai',
  JOB_TRACKER: 'job_tracker',
  MARKETING_EMAIL: 'marketing_email',
  EVENT_REMINDER: 'event_reminder',
  LOCATION_SHARE: 'location_share',
  CONTACT_REPLY: 'contact_reply',
};

// Every type the Profile screen lists, in reading order.
export const ALL_CONSENT_TYPES = [
  CONSENT_TYPES.ACCOUNT_TERMS,
  CONSENT_TYPES.ONBOARDING_PROFILE,
  CONSENT_TYPES.NEXA_AI,
  CONSENT_TYPES.RESUME_STORAGE,
  CONSENT_TYPES.RESUME_AI,
  CONSENT_TYPES.JOB_TRACKER,
  CONSENT_TYPES.LOCATION_SHARE,
  CONSENT_TYPES.CONTACT_REPLY,
  CONSENT_TYPES.MARKETING_EMAIL,
  CONSENT_TYPES.EVENT_REMINDER,
];

const QUEUE_KEY = 'settlesmart.pendingConsent';
const localKey = (type) => `settlesmart.consent.${POLICY_VERSION}.${type}`;

// The answer is kept on the device too, so a signed-out visitor is never asked
// the same question again on the next visit.
export function readLocalConsent(type) {
  try {
    const value = localStorage.getItem(localKey(type));
    return value === CONSENT_STATUS.ACCEPTED || value === CONSENT_STATUS.DECLINED ? value : null;
  } catch (_error) {
    return null;
  }
}

export function writeLocalConsent(type, status) {
  try {
    localStorage.setItem(localKey(type), status);
  } catch (_error) {
    // Private mode: the answer lasts for this visit.
  }
}

// 'pending' | 'accepted' | 'declined'
export async function getConsentStatus(type) {
  try {
    const me = await base44.auth.me();
    if (me) {
      const rows = await base44.entities.ConsentLog.filter({
        created_by_id: me.id,
        consent_type: type,
        policy_version: POLICY_VERSION,
      });
      const row = (rows || [])[0];
      if (row?.status === CONSENT_STATUS.ACCEPTED || row?.status === CONSENT_STATUS.DECLINED) {
        return { status: row.status, record: row };
      }
      // A row written before answers had a status was an acceptance.
      if (row) return { status: CONSENT_STATUS.ACCEPTED, record: row };
    }
  } catch (_error) {
    // Signed out, or the record cannot be read: fall back to this device.
  }
  return { status: readLocalConsent(type) || CONSENT_STATUS.PENDING, record: null };
}

// Records the answer for the signed-in person and remembers it on the device.
// A decline is stored exactly like an accept, with its own status and date.
export async function answerConsent(type, status, sourcePage) {
  if (status !== CONSENT_STATUS.ACCEPTED && status !== CONSENT_STATUS.DECLINED) return null;
  writeLocalConsent(type, status);
  try {
    const me = await base44.auth.me();
    if (!me) return null;
    const rows = await base44.entities.ConsentLog.filter({
      created_by_id: me.id,
      consent_type: type,
      policy_version: POLICY_VERSION,
    });
    const existing = (rows || [])[0];
    const payload = {
      status,
      granted_at: new Date().toISOString(),
      source_page: sourcePage || (typeof window !== 'undefined' ? window.location.pathname : ''),
    };
    if (existing) return await base44.entities.ConsentLog.update(existing.id, payload);
    return await base44.entities.ConsentLog.create({
      user: me.id,
      consent_type: type,
      policy_version: POLICY_VERSION,
      ...payload,
    });
  } catch (_error) {
    return null;
  }
}

export const logConsent = (type, sourcePage) => answerConsent(type, CONSENT_STATUS.ACCEPTED, sourcePage);

// The Google sign-up leaves the page before a session exists, so its acceptance
// is queued and written as soon as the person lands back signed in.
export function queueConsent(type, sourcePage) {
  try {
    const queued = JSON.parse(localStorage.getItem(QUEUE_KEY) || '[]');
    if (!queued.some((item) => item.type === type)) queued.push({ type, sourcePage });
    localStorage.setItem(QUEUE_KEY, JSON.stringify(queued));
  } catch (_error) {
    // Private mode: the acceptance is written on the next signed-in visit instead.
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
    const saved = await answerConsent(item.type, CONSENT_STATUS.ACCEPTED, item.sourcePage);
    // Still signed out: keep the queue for the next visit.
    if (!saved) return;
  }
  try {
    localStorage.removeItem(QUEUE_KEY);
  } catch (_error) {
    // Nothing to clear.
  }
}