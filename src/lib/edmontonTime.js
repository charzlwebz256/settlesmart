// Edmonton wall-clock helpers. The app never trusts the browser's raw offset:
// Alberta runs on MST (UTC-7) all winter and MDT (UTC-6) from the second Sunday
// in March to the first Sunday in November.

const DAY_MS = 24 * 60 * 60 * 1000;
const DAY_S = 24 * 60 * 60;

function nthSunday(year, month, nth) {
  const firstDay = new Date(Date.UTC(year, month, 1)).getUTCDay();
  return 1 + ((7 - firstDay) % 7) + (nth - 1) * 7;
}

export function albertaOffsetHours(date = new Date()) {
  const year = date.getUTCFullYear();
  const startsAt = Date.UTC(year, 2, nthSunday(year, 2, 2), 9);
  const endsAt = Date.UTC(year, 10, nthSunday(year, 10, 1), 8);
  const at = date.getTime();
  return at >= startsAt && at < endsAt ? -6 : -7;
}

// Today's date and the seconds since midnight, as Edmonton reads them.
export function edmontonNow(date = new Date()) {
  const shifted = new Date(date.getTime() + albertaOffsetHours(date) * 60 * 60 * 1000);
  return {
    dateKey: shifted.toISOString().slice(0, 10),
    seconds: shifted.getUTCHours() * 3600 + shifted.getUTCMinutes() * 60 + shifted.getUTCSeconds(),
  };
}

export function clockLabel(seconds) {
  const wrapped = ((Math.round(seconds) % DAY_S) + DAY_S) % DAY_S;
  const hours = Math.floor(wrapped / 3600);
  const minutes = Math.floor((wrapped % 3600) / 60);
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

// Plain calendar arithmetic on a YYYY-MM-DD key, so a day is a day whatever the
// browser's timezone does.
export function dateKeyPlus(dateKey, days) {
  const base = new Date(`${dateKey}T12:00:00Z`);
  return new Date(base.getTime() + days * DAY_MS).toISOString().slice(0, 10);
}

export function daysBetween(fromKey, toKey) {
  const from = new Date(`${fromKey}T12:00:00Z`).getTime();
  const to = new Date(`${toKey}T12:00:00Z`).getTime();
  return Math.round((to - from) / DAY_MS);
}