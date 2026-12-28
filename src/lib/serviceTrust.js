import { addDays, differenceInCalendarDays, format, isValid, parseISO } from 'date-fns';

// Every verified listing is re-checked every quarter instead of once a year, so a
// dead phone number or a moved office never sits on the site for a full cycle.
export const REVIEW_CYCLE_DAYS = 90;

const toDate = (value) => {
  if (!value) return null;
  const date = value instanceof Date ? value : parseISO(String(value).slice(0, 10));
  return isValid(date) ? date : null;
};

export const formatDay = (date) => (date ? format(date, 'd MMM yyyy') : null);

export function nextReviewDate(verifiedAt) {
  const date = toDate(verifiedAt);
  return date ? addDays(date, REVIEW_CYCLE_DAYS) : null;
}

// What a listing can honestly claim about itself right now.
export function serviceTrust(service) {
  const status = service?.verification_status || 'pending';
  const verifiedOn = toDate(service?.verified_at);
  const nextReview = toDate(service?.next_review_at) || nextReviewDate(service?.verified_at);
  const daysLeft = nextReview ? differenceInCalendarDays(nextReview, new Date()) : null;
  const verified = status === 'verified' && Boolean(verifiedOn);
  const reviewDue = status === 'review_due' || status === 'needs_correction' || (verified && daysLeft !== null && daysLeft < 0);
  // Who to credit, and when it was last looked at. Where the verification fields
  // are empty, the record's own last update and the team behind the directory are
  // what the listing can honestly claim.
  const verifiedBy = String(service?.verified_by || '').trim() || 'SettleSmart team';
  const lastVerifiedOn = verifiedOn || toDate(service?.updated_date);

  return {
    verified,
    reviewDue,
    status,
    verifiedOn,
    nextReview,
    daysLeft,
    verifiedBy,
    lastVerifiedOn,
    lastVerifiedLabel: lastVerifiedOn ? `Last verified ${formatDay(lastVerifiedOn)} by ${verifiedBy}` : null,
    verifiedLabel: verified ? `Verified on ${formatDay(verifiedOn)}` : null,
    checkedLabel: verifiedOn ? `Last checked ${formatDay(verifiedOn)}` : 'Not yet checked',
    nextReviewLabel: nextReview ? `Next review ${formatDay(nextReview)}` : null,
  };
}