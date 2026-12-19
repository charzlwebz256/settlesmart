import { useEffect, useMemo, useState } from 'react';
import { base44 } from '@/api/base44Client';

// Matches arrive once two characters are typed, and not on every keystroke.
const DEBOUNCE_MS = 200;
const MAX_SUGGESTIONS = 8;
const SCHEDULE_CITY = 'Edmonton';
const SCHEDULE_PROVINCE = 'Alberta';

const PROVINCES = {
  AB: 'Alberta',
  BC: 'British Columbia',
  MB: 'Manitoba',
  NB: 'New Brunswick',
  NL: 'Newfoundland and Labrador',
  NS: 'Nova Scotia',
  NT: 'Northwest Territories',
  NU: 'Nunavut',
  ON: 'Ontario',
  PE: 'Prince Edward Island',
  QC: 'Quebec',
  SK: 'Saskatchewan',
  YT: 'Yukon',
};

// "8882 170 St NW, Edmonton, AB T5T 4M2, Canada" → street, city and province.
function parseAddress(address) {
  const parts = String(address || '')
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean);
  const street = parts[0] || '';
  const at = parts.findIndex((part) => PROVINCES[part.split(/\s+/)[0].toUpperCase()]);
  if (at > 0) {
    const code = parts[at].split(/\s+/)[0].toUpperCase();
    return { street, city: parts[at - 1] || '', province: PROVINCES[code] || '' };
  }
  return { street, city: parts.length >= 2 ? parts[parts.length - 2] : '', province: '' };
}

/**
 * The matches under a place field: the schedule's own stops (so street names and
 * addresses typed the way riders know them come back), then known places. The
 * rider's own city comes first, then the rest of their province, then Canada.
 */
export default function usePlaceSuggestions({ query, city, province, enabled = true }) {
  const [raw, setRaw] = useState({ stops: [], places: [] });
  const [searching, setSearching] = useState(false);
  const text = String(query || '').trim();
  const ready = enabled && text.length >= 2;

  useEffect(() => {
    if (!ready) {
      setRaw({ stops: [], places: [] });
      setSearching(false);
      return undefined;
    }

    let alive = true;
    setSearching(true);
    const timer = setTimeout(async () => {
      try {
        const [stopsResult, placesResult] = await Promise.all([
          base44.functions.invoke('etsLiveTransit', { action: 'search_stops', q: text }),
          base44.functions.invoke('localAreaInfo', {
            action: 'place_lookup',
            query: text,
            city,
            province,
          }),
        ]);
        if (!alive) return;
        setRaw({
          stops: Array.isArray(stopsResult.data?.stops) ? stopsResult.data.stops : [],
          places: Array.isArray(placesResult.data?.places) ? placesResult.data.places : [],
        });
      } catch (_error) {
        if (alive) setRaw({ stops: [], places: [] });
      } finally {
        if (alive) setSearching(false);
      }
    }, DEBOUNCE_MS);

    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [ready, text, city, province]);

  const suggestions = useMemo(() => {
    const homeCity = String(city || '').trim().toLowerCase();
    const homeProvince = String(province || '').trim().toLowerCase();
    const rankOf = (placeCity, placeProvince) => {
      if (homeCity && String(placeCity || '').trim().toLowerCase() === homeCity) return 0;
      if (homeProvince && String(placeProvince || '').trim().toLowerCase() === homeProvince) return 1;
      return 2;
    };

    const stops = raw.stops
      .filter((stop) => Number.isFinite(stop?.lat) && Number.isFinite(stop?.lng))
      .map((stop) => ({
        kind: 'stop',
        id: stop.id,
        name: stop.name,
        detail: 'Transit stop',
        city: SCHEDULE_CITY,
        address: `${stop.name}, ${SCHEDULE_CITY}`,
        lat: stop.lat,
        lng: stop.lng,
        rank: rankOf(SCHEDULE_CITY, SCHEDULE_PROVINCE),
      }));

    const places = raw.places
      .filter((place) => Number.isFinite(place?.lat) && Number.isFinite(place?.lng))
      .map((place) => {
        const parsed = parseAddress(place.address);
        return {
          kind: 'place',
          name: place.name,
          detail: parsed.street || place.address,
          city: parsed.city,
          address: place.address,
          lat: place.lat,
          lng: place.lng,
          rank: rankOf(parsed.city, parsed.province),
        };
      });

    // One row per name: the same transit centre has a platform per bay, and eight
    // rows of the same stop would push the real matches out.
    const seen = new Set();
    const unique = [...stops, ...places].filter((place) => {
      const key = `${place.kind}|${String(place.name || '').toLowerCase()}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });

    return unique.sort((a, b) => a.rank - b.rank).slice(0, MAX_SUGGESTIONS);
  }, [raw, city, province]);

  return { suggestions, searching };
}