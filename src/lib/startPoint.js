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
    if (!Array.isArray(parsed)) return [];
    // A journey saved before names existed gets one now, and is written back once
    // so its id stays the same every time the list is shown.
    let changed = false;
    const list = parsed.map((item, index) => {
      if (item?.id && item?.nickname) return item;
      changed = true;
      return {
        ...item,
        id: item?.id || `journey-saved-${index}-${String(item?.to?.name || 'trip').slice(0, 12)}`,
        nickname: item?.nickname || item?.to?.name || 'My journey',
      };
    });
    if (changed) localStorage.setItem(JOURNEYS_KEY, JSON.stringify(list));
    return list;
  } catch (_error) {
    return [];
  }
}

// Keep the ten most recent journeys, newest first. Every save carries its own id
// and the short name the person gave it, so the list can show it back and remove
// exactly that one.
export function saveJourney(journey) {
  try {
    const entry = {
      ...journey,
      id: journey.id || `journey-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      nickname: (journey.nickname || '').trim().slice(0, 40) || 'My journey',
      saved_at: journey.saved_at || new Date().toISOString(),
    };
    const existing = readSavedJourneys().filter((item) => item.id !== entry.id);
    const next = [entry, ...existing].slice(0, 10);
    localStorage.setItem(JOURNEYS_KEY, JSON.stringify(next));
    return next;
  } catch (_error) {
    return [];
  }
}

export function removeJourney(id) {
  try {
    const next = readSavedJourneys().filter((item) => item.id !== id);
    localStorage.setItem(JOURNEYS_KEY, JSON.stringify(next));
    return next;
  } catch (_error) {
    return [];
  }
}