// The journey start point is chosen once and then kept: on this device, and on
// the person's profile so it follows them to another device. Nothing here ever
// asks the browser where the device is.
const START_KEY = 'settlesmart:transit:start';
const JOURNEYS_KEY = 'settlesmart:transit:journeys';

export function readStartPoint() {
  try {
    const raw = localStorage.getItem(START_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!Number.isFinite(parsed?.lat) || !Number.isFinite(parsed?.lng)) return null;
    return {
      name: parsed.name || 'Start',
      address: parsed.address || '',
      lat: parsed.lat,
      lng: parsed.lng,
    };
  } catch (_error) {
    return null;
  }
}

export function writeStartPoint(start) {
  try {
    localStorage.setItem(START_KEY, JSON.stringify(start));
  } catch (_error) {
    // A private window without storage still keeps the choice for this visit.
  }
}

export function readSavedJourneys() {
  try {
    const raw = localStorage.getItem(JOURNEYS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch (_error) {
    return [];
  }
}

// Keep the ten most recent journeys, newest first.
export function saveJourney(journey) {
  try {
    const existing = readSavedJourneys();
    const next = [journey, ...existing].slice(0, 10);
    localStorage.setItem(JOURNEYS_KEY, JSON.stringify(next));
    return next;
  } catch (_error) {
    return [];
  }
}