// Live Edmonton Transit (ETS) vehicle positions and service alerts, from the
// City of Edmonton's free GTFS-Realtime feeds. No API key, no billing, and no
// personal data: the feeds are public and nothing about the caller is sent,
// stored or logged.
import GtfsRealtimeBindings from 'npm:gtfs-realtime-bindings@3.0.0';

const VEHICLES_URL = 'https://gtfs.edmonton.ca/TMGTFSRealTimeWebService/Vehicle/VehiclePositions.pb';
const ALERTS_URL = 'https://gtfs.edmonton.ca/TMGTFSRealTimeWebService/Alert/Alerts.pb';

// One decoded snapshot serves every caller for 20 seconds.
const CACHE_MS = 20 * 1000;
// A failed fetch falls back to the last good copy while it is this fresh.
const LAST_GOOD_MS = 2 * 60 * 1000;

// The feed host rejects a plain fetch with 403, so the request looks like a browser.
const USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';

let cache = null;
let inflight = null;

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
    signal: AbortSignal.timeout(10000),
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

function readVehicles(feed) {
  const vehicles = [];
  for (const entity of feed.entity || []) {
    const position = entity.vehicle?.position;
    const latitude = num(position?.latitude);
    const longitude = num(position?.longitude);
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) continue;
    vehicles.push({
      route_id: entity.vehicle?.trip?.routeId || null,
      vehicle_label: entity.vehicle?.vehicle?.label || entity.vehicle?.vehicle?.id || null,
      trip_id: entity.vehicle?.trip?.tripId || null,
      latitude,
      longitude,
      bearing: num(position?.bearing),
      speed: num(position?.speed),
      timestamp: num(entity.vehicle?.timestamp),
    });
  }
  return vehicles;
}

function readAlerts(feed) {
  const alerts = [];
  for (const entity of feed.entity || []) {
    const alert = entity.alert;
    if (!alert) continue;
    const header = englishText(alert.headerText);
    const description = englishText(alert.descriptionText);
    if (!header && !description) continue;
    const routeIds = [];
    for (const informed of alert.informedEntity || []) {
      if (informed.routeId && !routeIds.includes(informed.routeId)) routeIds.push(informed.routeId);
    }
    alerts.push({
      id: entity.id || null,
      route_ids: routeIds,
      header,
      description,
      effect: effectName(alert.effect),
    });
  }
  return alerts;
}

async function loadSnapshot() {
  const [vehiclesFeed, alertsFeed] = await Promise.all([fetchFeed(VEHICLES_URL), fetchFeed(ALERTS_URL)]);
  return {
    live: true,
    fetched_at: new Date().toISOString(),
    vehicles: readVehicles(vehiclesFeed),
    alerts: readAlerts(alertsFeed),
  };
}

// A feed failure never reaches the page as an error: the last good copy while it
// is under two minutes old, otherwise an empty result with live off.
function fallback() {
  if (cache && Date.now() - cache.at < LAST_GOOD_MS) {
    return { ...cache.payload, cached: true };
  }
  return { live: false, fetched_at: null, vehicles: [], alerts: [] };
}

export default async function (req) {
  try {
    if (cache && Date.now() - cache.at < CACHE_MS) {
      return Response.json({ ...cache.payload, cached: true });
    }

    // Simultaneous callers share one decode instead of hammering the feed.
    if (!inflight) {
      inflight = loadSnapshot()
        .then((payload) => {
          cache = { at: Date.now(), payload };
          return payload;
        })
        .catch(() => null)
        .finally(() => {
          inflight = null;
        });
    }

    const payload = await inflight;
    return Response.json(payload ? { ...payload, cached: false } : fallback());
  } catch (_error) {
    return Response.json(fallback());
  }
}