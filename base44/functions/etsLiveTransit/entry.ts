// Live Edmonton Transit (ETS) vehicle positions and service alerts, joined to the
// compact schedule index so every marker says what it actually is. No API key, no
// billing and no personal data: the feeds are public and nothing about the caller
// is sent, stored or logged.
import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import GtfsRealtimeBindings from 'npm:gtfs-realtime-bindings@3.0.0';
import { waitUntil } from 'base44:runtime';
import {
  EDMONTON_AREA,
  INDEX_TTL_MS,
  describeVehicle,
  effectKey,
  ensureFresh,
  insideArea,
  readIndex,
  shapeFor,
  stopsList,
} from '../../shared/transitIndex.ts';
import { nextDeparturesAt, planJourney, searchStops } from '../../shared/journeyPlan.ts';
import { osrmThrough } from '../../shared/routing.ts';

const VEHICLES_URL = 'https://gtfs.edmonton.ca/TMGTFSRealTimeWebService/Vehicle/VehiclePositions.pb';
const ALERTS_URL = 'https://gtfs.edmonton.ca/TMGTFSRealTimeWebService/Alert/Alerts.pb';

// One decoded snapshot serves every caller for 20 seconds.
const CACHE_MS = 20 * 1000;
// A failed fetch falls back to the last good copy while it is this fresh.
const LAST_GOOD_MS = 2 * 60 * 1000;
// A position older than this is not where the bus is any more, so it is dropped.
const MAX_AGE_S = 90;

// GTFS-Realtime occupancy, as the city reports it. Most ETS vehicles send no
// value at all, and 7 means "no data available", so both are reported as null
// rather than being turned into a crowding claim.
const OCCUPANCY = {
  0: 'empty',
  1: 'many_seats',
  2: 'few_seats',
  3: 'standing',
  4: 'crushed',
  5: 'full',
  6: 'not_accepting',
  8: 'not_boardable',
};

// The feed host rejects a plain fetch with 403, so the request looks like a browser.
const USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';

let cache = null;
let inflight = null;
let building = false;

// protobufjs hands back Long objects for the 64-bit fields, plain numbers for the rest.
const num = (value) => {
  if (value === null || value === undefined) return null;
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value.toNumber === 'function') return value.toNumber();
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

async function fetchFeed(url) {
  const response = await fetch(url, {
    headers: { 'User-Agent': USER_AGENT, Accept: 'application/x-protobuf, */*' },
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error(`feed responded ${response.status}`);
  const bytes = new Uint8Array(await response.arrayBuffer());
  return GtfsRealtimeBindings.transit_realtime.FeedMessage.decode(bytes);
}

// Alerts arrive translated; the English text is the one everyone can read, with
// whatever the feed supplies as the fallback.
function englishText(field) {
  const translations = field?.translation;
  if (!Array.isArray(translations) || translations.length === 0) return '';
  const english = translations.find((t) => !t.language || String(t.language).toLowerCase().startsWith('en'));
  return (english || translations[0])?.text || '';
}

function effectName(value) {
  const effects = GtfsRealtimeBindings.transit_realtime.Alert?.Effect;
  if (!effects) return 'unknown';
  const match = Object.keys(effects).find((key) => effects[key] === value && Number.isNaN(Number(key)));
  return match ? match.toLowerCase() : 'unknown';
}

// Every position the map can trust: inside the service area, reported in the last
// 90 seconds, and one per vehicle so a bus never appears twice.
function readVehicles(feed, loaded) {
  const area = loaded?.index?.area || EDMONTON_AREA;
  const nowSeconds = Date.now() / 1000;
  const feedStamp = num(feed?.header?.timestamp);
  const byVehicle = new Map();

  for (const entity of feed.entity || []) {
    const position = entity.vehicle?.position;
    const latitude = num(position?.latitude);
    const longitude = num(position?.longitude);
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) continue;
    if (!insideArea(area, latitude, longitude)) continue;

    const stamp =
      num(entity.vehicle?.timestamp) ?? num(entity.timestamp) ?? feedStamp ?? null;
    const age = stamp ? Math.max(0, Math.round(nowSeconds - stamp)) : null;
    if (age !== null && age > MAX_AGE_S) continue;

    const occupancy = num(entity.vehicle?.occupancy_status);
    const label = entity.vehicle?.vehicle?.label || entity.vehicle?.vehicle?.id || null;
    const key = String(label || entity.vehicle?.trip?.tripId || `${latitude},${longitude}`);
    const previous = byVehicle.get(key);
    if (previous && (previous.stamp || 0) >= (stamp || 0)) continue;

    byVehicle.set(key, {
      stamp,
      vehicle: {
        route_id: entity.vehicle?.trip?.routeId || null,
        trip_id: entity.vehicle?.trip?.tripId || null,
        vehicle_label: label,
        latitude,
        longitude,
        bearing: num(position?.bearing),
        speed: num(position?.speed),
        occupancy_status: occupancy !== null ? OCCUPANCY[occupancy] || null : null,
        timestamp: stamp,
        age_seconds: age,
      },
    });
  }

  const tripCodes = loaded?.tripCodes || null;
  const index = loaded?.index || null;
  return [...byVehicle.values()].map(({ vehicle }) => {
    const described = index && tripCodes ? describeVehicle(index, tripCodes, vehicle) : {};
    return { ...vehicle, ...described };
  });
}

function readAlerts(feed, index) {
  const alerts = [];
  for (const entity of feed.entity || []) {
    const alert = entity.alert;
    if (!alert) continue;
    const header = englishText(alert.headerText);
    const description = englishText(alert.descriptionText);
    if (!header && !description) continue;

    const routes = [];
    for (const informed of alert.informedEntity || []) {
      const id = informed.routeId;
      if (!id || routes.some((route) => route.id === id)) continue;
      routes.push({ id, short: index?.routes?.[id]?.[0] || id });
    }

    alerts.push({
      id: entity.id || null,
      routes,
      header,
      description,
      effect: effectKey(effectName(alert.effect)),
    });
  }
  return alerts;
}

// The schedule index is read once, and rebuilt in the background when it is
// missing or a day old, so a request never waits on a 19 MB download.
async function loadIndex(base44) {
  try {
    const loaded = await readIndex(base44);
    const stale = !loaded || Date.now() - loaded.version >= INDEX_TTL_MS;
    if (stale && !building) {
      building = true;
      waitUntil(
        ensureFresh(base44, { force: false })
          .catch(() => null)
          .finally(() => {
            building = false;
          })
      );
    }
    return loaded;
  } catch (_error) {
    return null;
  }
}

function buildSnapshot(vehiclesFeed, alertsFeed, loaded) {
  return {
    live: true,
    fetched_at: new Date().toISOString(),
    vehicles: readVehicles(vehiclesFeed, loaded),
    alerts: readAlerts(alertsFeed, loaded?.index || null),
    area: loaded?.index?.area || EDMONTON_AREA,
    index_ready: Boolean(loaded?.index),
    index_built_at: loaded?.built_at || null,
  };
}

// A feed failure never reaches the page as an error: the last good copy while it
// is under two minutes old, otherwise an empty result with live off.
function fallback() {
  if (cache && Date.now() - cache.at < LAST_GOOD_MS) {
    return { ...cache.payload, cached: true };
  }
  return {
    live: false,
    fetched_at: null,
    vehicles: [],
    alerts: [],
    area: EDMONTON_AREA,
    index_ready: false,
    index_built_at: null,
  };
}

async function snapshot(base44) {
  if (cache && Date.now() - cache.at < CACHE_MS) {
    return { ...cache.payload, cached: true };
  }

  // Simultaneous callers share one decode instead of hammering the feed.
  if (!inflight) {
    inflight = (async () => {
      const loaded = await loadIndex(base44);
      const [vehiclesFeed, alertsFeed] = await Promise.all([fetchFeed(VEHICLES_URL), fetchFeed(ALERTS_URL)]);
      const payload = buildSnapshot(vehiclesFeed, alertsFeed, loaded);
      cache = { at: Date.now(), payload };
      return payload;
    })()
      .catch(() => null)
      .finally(() => {
        inflight = null;
      });
  }

  const payload = await inflight;
  return payload ? { ...payload, cached: false } : fallback();
}

// Road geometry for one ride: the streets its stops sit on, in order. Cached by
// the stop sequence, because a route only changes shape when it is rerouted.
const ridePaths = new Map();
const RIDE_PATH_TTL_MS = 30 * 60 * 1000;

function ridePathKey(points) {
  return points.map(([lat, lng]) => `${lat.toFixed(4)},${lng.toFixed(4)}`).join(';');
}

export default async function (req) {
  try {
    const body = await req.json().catch(() => ({}));
    const action = body?.action || 'live';
    const base44 = createClientFromRequest(req);

    // The road a bus drives between its stops, so the live marker follows the
    // street instead of cutting across a block.
    if (action === 'ride_path') {
      const points = (Array.isArray(body?.points) ? body.points : [])
        .map((pair) => (Array.isArray(pair) ? [Number(pair[0]), Number(pair[1])] : null))
        .filter(
          (pair) =>
            pair &&
            Number.isFinite(pair[0]) &&
            Number.isFinite(pair[1]) &&
            Math.abs(pair[0]) <= 90 &&
            Math.abs(pair[1]) <= 180
        )
        .slice(0, 80);
      if (points.length < 2) return Response.json({ path: [] });
      const key = ridePathKey(points);
      const hit = ridePaths.get(key);
      if (hit && Date.now() - hit.at < RIDE_PATH_TTL_MS) {
        return Response.json({ path: hit.path, cached: true });
      }
      const path = await osrmThrough(points);
      if (path.length > 1) {
        if (ridePaths.size > 60) ridePaths.clear();
        ridePaths.set(key, { at: Date.now(), path });
      }
      return Response.json({ path });
    }

    // The stops, a route shape, a stop search and a planned journey all come from
    // the daily schedule index, fetched only when the rider asks for them.
    if (
      action === 'stops' ||
      action === 'route' ||
      action === 'search_stops' ||
      action === 'journey' ||
      action === 'next_departures'
    ) {
      const loaded = await loadIndex(base44);
      if (!loaded?.index) {
        if (action === 'journey') return Response.json({ ready: false, options: [] });
        if (action === 'search_stops') return Response.json({ stops: [] });
        if (action === 'next_departures') return Response.json({ departures: [] });
        return Response.json(action === 'stops' ? { stops: [] } : { shape: [] });
      }
      if (action === 'stops') return Response.json({ stops: stopsList(loaded.index) });

      if (action === 'search_stops') {
        return Response.json({ stops: searchStops(loaded.index, body?.q, 8) });
      }

      // What leaves this stop next on the same route direction: the "Also at"
      // line under a boarding stop, straight from the published schedule.
      if (action === 'next_departures') {
        const pattern = String(body?.pattern || '');
        const stopId = String(body?.stop_id || '');
        if (!pattern || !stopId) return Response.json({ error: 'pattern and stop_id are required' }, { status: 400 });
        return Response.json({
          departures: nextDeparturesAt(loaded.index, loaded.tripIds, pattern, stopId, body?.after, 3),
        });
      }

      if (action === 'journey') {
        return Response.json({
          ready: true,
          ...planJourney(loaded.index, loaded.tripIds, {
            from: body?.from,
            to: body?.to,
            now: body?.now,
            mode: body?.mode,
            clock: body?.clock,
          }),
        });
      }

      const routeId = String(body?.route_id || '').trim();
      if (!routeId) return Response.json({ error: 'route_id is required' }, { status: 400 });
      return Response.json({ route_id: routeId, shape: shapeFor(loaded.index, routeId) });
    }

    return Response.json(await snapshot(base44));
  } catch (_error) {
    return Response.json(fallback());
  }
}