import { albertaOffsetHours } from '@/lib/edmontonTime';

// The planner works in Edmonton seconds since midnight, so the absolute instant
// of a departure is that date's Edmonton midnight plus those seconds. The offset
// is read from the departure's own date, so a summer trip is never an hour out.
export function departureInstant(dateKey, seconds) {
  const parts = String(dateKey || '').split('-').map(Number);
  const [year, month, day] = parts;
  if (!year || !month || !day || !Number.isFinite(seconds)) return null;
  const localMs = Date.UTC(year, month - 1, day) + Math.round(seconds) * 1000;
  const offset = albertaOffsetHours(new Date(localMs));
  return new Date(localMs - offset * 3600 * 1000);
}

// "leaves 07:42" reads better than a timestamp in the saved journey list.
export function departureLabel(dateKey, seconds) {
  const at = departureInstant(dateKey, seconds);
  if (!at) return '';
  return at.toLocaleTimeString('en-CA', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: 'America/Edmonton',
  });
}