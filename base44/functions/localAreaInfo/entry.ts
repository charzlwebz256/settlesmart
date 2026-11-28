import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { cleanText, safeUrl } from '../../shared/safeUrl.ts';
import { planRoute } from '../../shared/routing.ts';

const PLACES_SCHEMA = {
  type: 'object',
  properties: {
    places: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          category: { type: 'string' },
          address: { type: 'string' },
          phone: { type: 'string' },
          website: { type: 'string' },
          notes: { type: 'string' },
        },
      },
    },
  },
};

const SUGGESTIONS_SCHEMA = {
  type: 'object',
  properties: {
    places: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          address: { type: 'string' },
          lat: { type: 'number' },
          lng: { type: 'number' },
        },
      },
    },
  },
};

// Weather, nearby services, and the map lookups used by the transit page.
export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const payload = await req.json().catch(() => ({}));
    const action = payload.action;
    const llm = (args) => base44.asServiceRole.integrations.Core.InvokeLLM(args);

    if (action === 'weather') {
      const city = cleanText(payload.city, 80);
      if (!city) return Response.json({ error: 'A city is required.' }, { status: 400 });
      const province = cleanText(payload.province, 60);

      const result = await llm({
        prompt: `Get current weather conditions for ${city}, ${province || 'Canada'}. Return ONLY: temperature (C), condition (sunny/cloudy/rainy), humidity (%), wind_speed (km/h), visibility (km), feels_like (C). Format as JSON.`,
        add_context_from_internet: true,
        response_json_schema: {
          type: 'object',
          properties: {
            temperature: { type: 'number' },
            condition: { type: 'string' },
            humidity: { type: 'number' },
            wind_speed: { type: 'number' },
            visibility: { type: 'number' },
            feels_like: { type: 'number' },
          },
        },
      });

      return Response.json({ weather: result || null });
    }

    if (action === 'nearby_services') {
      const city = cleanText(payload.city, 80);
      if (!city) return Response.json({ error: 'A city is required.' }, { status: 400 });
      const province = cleanText(payload.province, 60);

      const result = await llm({
        prompt: `Find 8 real, currently operating local services for newcomers in ${city}, ${province || 'Canada'}.
Include 2 of each: food banks, walk-in clinics, settlement agencies, community centres.
For each return: name, category (food_bank/clinic/settlement/community), address, phone, website, notes (one short sentence).`,
        add_context_from_internet: true,
        response_json_schema: PLACES_SCHEMA,
      });

      const places = (Array.isArray(result?.places) ? result.places.slice(0, 12) : []).map((place) => ({
        name: cleanText(place?.name, 140),
        category: ['food_bank', 'clinic', 'settlement', 'community'].includes(place?.category) ? place.category : 'community',
        address: cleanText(place?.address, 200),
        phone: cleanText(place?.phone, 40),
        website: safeUrl(place?.website),
        notes: cleanText(place?.notes, 300),
      }));

      return Response.json({ places });
    }

    if (action === 'place_lookup') {
      const query = cleanText(payload.query, 120);
      if (query.length < 2) return Response.json({ places: [] });

      const city = cleanText(payload.city, 80);
      const province = cleanText(payload.province, 80);
      const near = Array.isArray(payload.near) ? payload.near.map(Number) : [];
      const hasNear = near.length === 2 && Number.isFinite(near[0]) && Number.isFinite(near[1]);
      const home = [city, province].filter(Boolean).join(', ');

      // Results are scoped to the rider's own area first: a search for a common
      // name (a mall, a library) must not return a place in another province.
      const result = await llm({
        prompt: `Find 8 real places or street addresses in Canada matching "${query}".
${home ? `The person is in ${home}, Canada. Return places in and around ${home} first, and only include a place elsewhere in Canada when nothing nearby matches.` : 'Return places across Canada, closest to a Canadian city centre first.'}
Never return a place outside Canada. For each return: name, full street address including city and province, and its exact latitude and longitude.`,
        add_context_from_internet: true,
        response_json_schema: SUGGESTIONS_SCHEMA,
      });

      const distanceKm = (latA: number, lngA: number, latB: number, lngB: number) => {
        const toRad = (value: number) => (value * Math.PI) / 180;
        const dLat = toRad(latB - latA);
        const dLng = toRad(lngB - lngA);
        const a =
          Math.sin(dLat / 2) ** 2 +
          Math.cos(toRad(latA)) * Math.cos(toRad(latB)) * Math.sin(dLng / 2) ** 2;
        return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
      };

      const places = (Array.isArray(result?.places) ? result.places.slice(0, 10) : [])
        .map((place) => ({
          name: cleanText(place?.name, 140),
          address: cleanText(place?.address, 200),
          lat: Number(place?.lat),
          lng: Number(place?.lng),
        }))
        .filter((place) => Number.isFinite(place.lat) && Number.isFinite(place.lng))
        .map((place) => ({
          ...place,
          distance_km: hasNear ? Math.round(distanceKm(near[0], near[1], place.lat, place.lng) * 10) / 10 : null,
        }))
        .sort((a, b) => {
          if (a.distance_km === null || b.distance_km === null) return 0;
          return a.distance_km - b.distance_km;
        })
        .slice(0, 6);

      return Response.json({ places });
    }

    if (action === 'geocode') {
      const address = cleanText(payload.address, 200);
      if (!address) return Response.json({ error: 'An address is required.' }, { status: 400 });

      const result = await llm({
        prompt: `Get the latitude and longitude coordinates for "${address}" in Canada. Return ONLY JSON: {"lat": number, "lng": number}`,
        add_context_from_internet: true,
        response_json_schema: {
          type: 'object',
          properties: { lat: { type: 'number' }, lng: { type: 'number' } },
        },
      });

      const lat = Number(result?.lat);
      const lng = Number(result?.lng);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
        return Response.json({ error: 'Could not find that address.' }, { status: 404 });
      }
      return Response.json({ lat, lng });
    }

    if (action === 'route') {
      const start = Array.isArray(payload.start) ? payload.start.map(Number) : [];
      const end = Array.isArray(payload.end) ? payload.end.map(Number) : [];
      const valid = (pair) => pair.length === 2 && Number.isFinite(pair[0]) && Number.isFinite(pair[1])
        && Math.abs(pair[0]) <= 90 && Math.abs(pair[1]) <= 180;
      if (!valid(start) || !valid(end)) return Response.json({ error: 'Two valid coordinate pairs are required.' }, { status: 400 });

      const mode = ['walking', 'cycling', 'transit', 'driving'].includes(payload.mode) ? payload.mode : 'transit';
      const route = await planRoute(start, end, mode);

      return Response.json({ route });
    }

    if (action === 'reverse_geocode') {
      const latitude = Number(payload.latitude);
      const longitude = Number(payload.longitude);
      if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
        return Response.json({ error: 'Valid coordinates are required.' }, { status: 400 });
      }

      // The country is read from the geocoder, never assumed. A coordinate pair
      // outside Canada comes back as in_canada: false instead of being mapped to
      // a Canadian city, which is how a visitor ends up seeing another country's
      // services.
      const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${latitude}&lon=${longitude}&zoom=10&addressdetails=1&accept-language=en`;
      const response = await fetch(url, {
        headers: { 'User-Agent': 'SettleSmart/1.0 (newcomer settlement app)', 'Accept': 'application/json' },
        signal: AbortSignal.timeout(8000),
      });
      if (!response.ok) {
        return Response.json({ error: 'Could not look up that location.' }, { status: 502 });
      }
      const data = await response.json().catch(() => null);
      const parts = data?.address || {};
      const countryCode = String(parts.country_code || '').toLowerCase();
      const city = parts.city || parts.town || parts.village || parts.municipality || parts.county || '';

      return Response.json({
        in_canada: countryCode === 'ca',
        country_code: countryCode,
        country: cleanText(parts.country, 80),
        city: cleanText(city, 80),
        province: cleanText(parts.state || parts.province, 80),
      });
    }

    // Street address and postal code for a coordinate pair, so the map can name a place instead of numbers.
    if (action === 'reverse_address') {
      const latitude = Number(payload.latitude);
      const longitude = Number(payload.longitude);
      if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
        return Response.json({ error: 'Valid coordinates are required.' }, { status: 400 });
      }

      let address = '';
      let postal = '';
      let city = '';
      let province = '';
      let countryCode = '';

      // Reverse geocoding runs only on the free OpenStreetMap geocoder. No Google
      // key is read here on purpose: the one Google key the app holds is the
      // browser map key, which every visitor receives, so it must never be able
      // to bill the app's Google account.
      const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${latitude}&lon=${longitude}&zoom=18&addressdetails=1&accept-language=en`;
      const response = await fetch(url, {
        headers: { 'User-Agent': 'SettleSmart/1.0 (newcomer settlement app)', 'Accept': 'application/json' },
      });
      if (response.ok) {
        const data = await response.json().catch(() => null);
        const parts = data?.address || {};
        countryCode = String(parts.country_code || '').toLowerCase();
        const street = [parts.house_number, parts.road].filter(Boolean).join(' ');
        const locality = parts.city || parts.town || parts.village || parts.hamlet || parts.suburb || '';
        const joined = [street, locality, parts.state || parts.province || '', parts.postcode || '']
          .map((part) => String(part || '').trim())
          .filter(Boolean)
          .join(', ');
        const fallback = String(data?.display_name || '')
          .split(',')
          .map((part) => part.trim())
          .filter(Boolean)
          .slice(0, 3)
          .join(', ');
        address = cleanText(joined || fallback, 200);
        if (parts.postcode) postal = cleanText(parts.postcode, 12);
        if (locality) city = cleanText(locality, 80);
        if (parts.state || parts.province) province = cleanText(parts.state || parts.province, 80);
      }

      return Response.json({
        address: address || '',
        postal_code: postal || '',
        city: city || '',
        province: province || '',
        // The caller must check this before showing an address as the rider's
        // own location: a point outside Canada is not a usable Canadian address.
        in_canada: countryCode === 'ca',
        country_code: countryCode,
      });
    }

    return Response.json({ error: 'Unknown action.' }, { status: 400 });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}