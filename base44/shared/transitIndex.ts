// The compact Edmonton transit schedule index.
//
// The city publishes a 19 MB GTFS zip whose stop_times file alone is 180 MB. The
// map needs none of that: only the route names, the stop positions, the stop
// sequence of each route direction, and the headsign and direction behind every
// trip id. Reduced to that, the whole schedule is about 2 MB, built once a day,
// gzipped and stored as a file so no visitor ever downloads the zip.
import { Inflate, gzipSync, gunzipSync } from 'npm:fflate@0.8.2';

export const GTFS_ZIP_URL = 'https://gtfs.edmonton.ca/TMGTFSRealTimeWebService/GTFS/GTFS.zip';

// A build is reused for a day. A failed build leaves the previous one in place.
export const INDEX_TTL_MS = 24 * 60 * 60 * 1000;

const MAX_STOP_NAME = 60;
const INFLATE_STEP = 1 << 20;
// Road geometry is thinned to one point every 20 m, which keeps a bus's path
// smooth along the road while the whole network's shapes stay small.
const SHAPE_MIN_GAP_M = 20;
const MAX_SHAPE_POINTS = 600;

// The feed host rejects a plain fetch, so the request looks like a browser.
const USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';

// Fallback service area (minLat, maxLat, minLng, maxLng) when no index is built
// yet, so a stray coordinate still cannot fly a marker off the map.
export const EDMONTON_AREA = [53.25, 53.72, -113.94, -113.2];

// A parsed index is reused in memory while the isolate stays warm, so a busy
// minute is not a file download per page view. It is keyed to the build it came
// from, so a fresh build is picked up as soon as the record changes.
let memory = null;

const round6 = (value) => Math.round(value * 1e6) / 1e6;
const round5 = (value) => Math.round(value * 1e5) / 1e5;
const round4 = (value) => Math.round(value * 1e4) / 1e4;

// GTFS writes times as HH:MM:SS, and a trip that runs past midnight keeps
// counting (25:10:00), so the value is plain seconds since midnight.
function clockSeconds(value) {
  const text = String(value || '').trim();
  if (!text) return null;
  const parts = text.split(':');
  if (parts.length < 2) return null;
  const hours = Number(parts[0]);
  const minutes = Number(parts[1]);
  const seconds = Number(parts[2] || 0);
  if (!Number.isFinite(hours) || !Number.isFinite(minutes) || !Number.isFinite(seconds)) return null;
  return hours * 3600 + minutes * 60 + seconds;
}

function splitCsv(line) {
  const out = [];
  let current = '';
  let quoted = false;
  for (let i = 0; i < line.length; i += 1) {
    const char = line[i];
    if (quoted) {
      if (char === '"') {
        if (line[i + 1] === '"') {
          current += '"';
          i += 1;
        } else {
          quoted = false;
        }
      } else {
        current += char;
      }
    } else if (char === '"') {
      quoted = true;
    } else if (char === ',') {
      out.push(current);
      current = '';
    } else {
      current += char;
    }
  }
  out.push(current);
  return out;
}

// A GTFS file arrives as a stream of decompressed chunks, so lines are rebuilt
// across chunk boundaries and handed over one at a time.
function makeSink(onLine) {
  const decoder = new TextDecoder();
  let tail = '';
  const emit = (raw) => {
    const line = raw.charCodeAt(raw.length - 1) === 13 ? raw.slice(0, -1) : raw;
    if (line) onLine(line);
  };
  return {
    push(chunk) {
      if (!chunk || !chunk.length) return;
      const text = tail + decoder.decode(chunk, { stream: true });
      const lines = text.split('\n');
      tail = lines.pop() || '';
      lines.forEach(emit);
    },
    end() {
      emit(tail + decoder.decode());
      tail = '';
    },
  };
}

// The zip is read from its central directory so each member is located exactly,
// instead of walking the whole archive once per file.
function zipEntries(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let eocd = -1;
  const stop = Math.max(0, bytes.length - 66000);
  for (let i = bytes.length - 22; i >= stop; i -= 1) {
    if (view.getUint32(i, true) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error('the GTFS zip has no central directory');

  const entries = new Map();
  const total = view.getUint16(eocd + 10, true);
  let offset = view.getUint32(eocd + 16, true);
  for (let i = 0; i < total; i += 1) {
    if (offset + 46 > bytes.length || view.getUint32(offset, true) !== 0x02014b50) break;
    const nameLength = view.getUint16(offset + 28, true);
    const name = new TextDecoder().decode(bytes.subarray(offset + 46, offset + 46 + nameLength));
    entries.set(name, {
      method: view.getUint16(offset + 10, true),
      compressedSize: view.getUint32(offset + 20, true),
      localOffset: view.getUint32(offset + 42, true),
    });
    offset += 46 + nameLength + view.getUint16(offset + 30, true) + view.getUint16(offset + 32, true);
  }
  return entries;
}

// One member, inflated a megabyte at a time: the stop_times file is 180 MB and
// must never be held in memory at once.
function readEntry(bytes, entry, onChunk) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const nameLength = view.getUint16(entry.localOffset + 26, true);
  const extraLength = view.getUint16(entry.localOffset + 28, true);
  const start = entry.localOffset + 30 + nameLength + extraLength;
  const data = bytes.subarray(start, start + entry.compressedSize);

  if (entry.method === 0) {
    onChunk(data, true);
    return;
  }

  const inflate = new Inflate((chunk, final) => {
    onChunk(chunk && chunk.length ? chunk : null, final);
  });
  for (let i = 0; i < data.length; i += INFLATE_STEP) {
    const end = Math.min(i + INFLATE_STEP, data.length);
    inflate.push(data.subarray(i, end), end === data.length);
  }
}

export async function buildIndex() {
  const response = await fetch(GTFS_ZIP_URL, {
    headers: {
      'User-Agent': USER_AGENT,
      Accept: 'application/zip, application/octet-stream, */*',
    },
    signal: AbortSignal.timeout(180000),
  });
  if (!response.ok) throw new Error(`GTFS zip responded ${response.status}`);
  const bytes = new Uint8Array(await response.arrayBuffer());
  const entries = zipEntries(bytes);

  const routes = {};
  const stops = {};
  const heads = [];
  const headIndex = new Map();
  // trip id -> the route, direction and headsign it runs under.
  const tripInfo = new Map();
  // "route|direction" -> the longest stop sequence found for it.
  const routeStops = new Map();
  // The same key -> the seconds from the first stop to every stop, and the
  // headsign the pattern runs under, so a journey can be timed and named.
  const patternTimes = new Map();
  const patternHeads = new Map();
  // "route|direction" -> every trip's departure from its first stop.
  const departures = new Map();
  // shape id -> its points as a flat [sequence, lat, lng, ...] list.
  const shapePoints = new Map();
  // "route|direction" -> how many trips run on each shape, so the pattern's
  // commonest shape is the one drawn along the road.
  const patternShapeVotes = new Map();

  let routeCols = null;
  let tripCols = null;
  let stopCols = null;
  let shapeCols = null;
  let stTrip = -1;
  let stStop = -1;
  let stSeq = -1;
  let stDep = -1;
  let stArr = -1;
  let stReady = false;
  let currentTrip = null;
  let sequence = [];

  const flushTrip = () => {
    if (currentTrip && sequence.length > 1) {
      const info = tripInfo.get(currentTrip);
      const first = sequence[0][2];
      if (info && first !== null) {
        const key = `${info.r}|${info.d}`;
        // Seconds between the first stop and every stop, so a departure at any
        // stop and the ride time between two of them both come from the schedule.
        const offsets = [];
        let last = 0;
        sequence.forEach((entry) => {
          if (entry[2] !== null) last = entry[2] - first;
          offsets.push(last);
        });
        const previous = routeStops.get(key);
        if (!previous || sequence.length > previous.length) {
          routeStops.set(
            key,
            sequence.map((entry) => entry[0])
          );
          patternTimes.set(key, offsets);
          patternHeads.set(key, heads[info.h] || '');
        }
        let list = departures.get(key);
        if (!list) {
          list = [];
          departures.set(key, list);
        }
        list.push([first, currentTrip]);
      }
    }
    sequence = [];
  };

  const sinks = {
    'routes.txt': makeSink((line) => {
      if (!routeCols) {
        const header = splitCsv(line);
        routeCols = {
          id: header.indexOf('route_id'),
          short: header.indexOf('route_short_name'),
          long: header.indexOf('route_long_name'),
          color: header.indexOf('route_color'),
        };
        return;
      }
      const row = splitCsv(line);
      const id = row[routeCols.id];
      if (!id) return;
      routes[id] = [
        (row[routeCols.short] || '').trim(),
        (row[routeCols.long] || '').trim(),
        (row[routeCols.color] || '').trim(),
      ];
    }),

    'trips.txt': makeSink((line) => {
      if (!tripCols) {
        const header = splitCsv(line);
        tripCols = {
          id: header.indexOf('trip_id'),
          route: header.indexOf('route_id'),
          dir: header.indexOf('direction_id'),
          head: header.indexOf('trip_headsign'),
          shape: header.indexOf('shape_id'),
        };
        return;
      }
      const row = splitCsv(line);
      const id = row[tripCols.id];
      if (!id) return;
      // The shape a trip drives is what lets its bus be drawn along the road.
      const shapeId = tripCols.shape >= 0 ? (row[tripCols.shape] || '').trim() : '';
      if (shapeId) {
        const key = `${row[tripCols.route] || ''}|${row[tripCols.dir] === '1' ? 1 : 0}`;
        let votes = patternShapeVotes.get(key);
        if (!votes) {
          votes = new Map();
          patternShapeVotes.set(key, votes);
        }
        votes.set(shapeId, (votes.get(shapeId) || 0) + 1);
      }
      const headsign = (row[tripCols.head] || '').trim();
      let index = headIndex.get(headsign);
      if (index === undefined) {
        index = heads.length;
        heads.push(headsign);
        headIndex.set(headsign, index);
      }
      tripInfo.set(id, { r: row[tripCols.route] || '', d: row[tripCols.dir] === '1' ? 1 : 0, h: index });
    }),

    'stops.txt': makeSink((line) => {
      if (!stopCols) {
        const header = splitCsv(line);
        stopCols = {
          id: header.indexOf('stop_id'),
          name: header.indexOf('stop_name'),
          lat: header.indexOf('stop_lat'),
          lon: header.indexOf('stop_lon'),
        };
        return;
      }
      const row = splitCsv(line);
      const id = row[stopCols.id];
      const lat = Number(row[stopCols.lat]);
      const lon = Number(row[stopCols.lon]);
      if (!id || !Number.isFinite(lat) || !Number.isFinite(lon)) return;
      stops[id] = [(row[stopCols.name] || '').trim().slice(0, MAX_STOP_NAME), round6(lat), round6(lon)];
    }),

    'shapes.txt': makeSink((line) => {
      if (!shapeCols) {
        const header = splitCsv(line);
        shapeCols = {
          id: header.indexOf('shape_id'),
          lat: header.indexOf('shape_pt_lat'),
          lon: header.indexOf('shape_pt_lon'),
          seq: header.indexOf('shape_pt_sequence'),
        };
        return;
      }
      // Only a few unquoted columns are read, so most rows skip the CSV parser.
      const row = line.indexOf('"') === -1 ? line.split(',') : splitCsv(line);
      const id = row[shapeCols.id];
      if (!id) return;
      const lat = Number(row[shapeCols.lat]);
      const lon = Number(row[shapeCols.lon]);
      if (!Number.isFinite(lat) || !Number.isFinite(lon)) return;
      let flat = shapePoints.get(id);
      if (!flat) {
        flat = [];
        shapePoints.set(id, flat);
      }
      const seq = Number(row[shapeCols.seq]);
      flat.push(Number.isFinite(seq) ? seq : flat.length / 3, round5(lat), round5(lon));
    }),

    'stop_times.txt': makeSink((line) => {
      if (!stReady) {
        const header = splitCsv(line);
        stTrip = header.indexOf('trip_id');
        stStop = header.indexOf('stop_id');
        stSeq = header.indexOf('stop_sequence');
        stDep = header.indexOf('departure_time');
        stArr = header.indexOf('arrival_time');
        stReady = true;
        return;
      }
      // Only a few unquoted columns are read, so most rows skip the CSV parser.
      const row = line.indexOf('"') === -1 ? line.split(',') : splitCsv(line);
      const trip = row[stTrip];
      if (trip !== currentTrip) {
        flushTrip();
        currentTrip = trip;
      }
      const clock = clockSeconds(stDep >= 0 ? row[stDep] : null) ?? clockSeconds(stArr >= 0 ? row[stArr] : null);
      sequence.push([row[stStop], Number(row[stSeq]), clock]);
    }),
  };

  const read = (name) => {
    const entry = entries.get(name);
    const sink = sinks[name];
    if (!entry || !sink) return;
    readEntry(bytes, entry, (chunk, final) => {
      if (chunk) sink.push(chunk);
      if (final) sink.end();
    });
  };

  // The trip table is read before the stop sequences, because a sequence only
  // becomes a route shape once its trip's route and direction are known.
  read('routes.txt');
  read('trips.txt');
  read('stops.txt');
  read('shapes.txt');
  read('stop_times.txt');
  flushTrip();

  // Trip ids are stored once each, with headsign and direction folded into a
  // single number: headsign index * 2 + direction.
  const tripParts = [];
  const tripOrder = new Map();
  tripInfo.forEach((info, id) => {
    tripOrder.set(id, tripParts.length);
    tripParts.push(`${id},${info.h * 2 + info.d}`);
  });

  const routeSequences = {};
  routeStops.forEach((list, key) => {
    routeSequences[key] = list;
  });

  const patternDurations = {};
  patternTimes.forEach((list, key) => {
    patternDurations[key] = list;
  });

  // Departures are stored as flat [seconds, trip index] pairs, so each trip id is
  // written once in the trip table instead of once per departure.
  const patternDepartures = {};
  let departureCount = 0;
  departures.forEach((list, key) => {
    list.sort((a, b) => a[0] - b[0]);
    const flat = [];
    list.forEach(([seconds, trip]) => {
      const index = tripOrder.get(trip);
      if (index === undefined) return;
      flat.push(seconds, index);
    });
    if (flat.length) {
      patternDepartures[key] = flat;
      departureCount += flat.length / 2;
    }
  });

  const patternHeadsigns = {};
  patternHeads.forEach((name, key) => {
    patternHeadsigns[key] = name;
  });

  // The road each route direction actually drives, thinned so the whole network
  // fits in the index. A bus is drawn along this, never across a corner.
  const patternShapes = {};
  patternShapeVotes.forEach((votes, key) => {
    let best = null;
    let bestCount = -1;
    votes.forEach((count, id) => {
      if (count > bestCount) {
        best = id;
        bestCount = count;
      }
    });
    const path = simplifyShape(shapePoints.get(best), MAX_SHAPE_POINTS);
    if (path.length > 1) patternShapes[key] = path;
  });
  shapePoints.clear();

  let minLat = 90;
  let maxLat = -90;
  let minLng = 180;
  let maxLng = -180;
  Object.keys(stops).forEach((id) => {
    const [, lat, lon] = stops[id];
    if (lat < minLat) minLat = lat;
    if (lat > maxLat) maxLat = lat;
    if (lon < minLng) minLng = lon;
    if (lon > maxLng) maxLng = lon;
  });
  const area =
    minLat < maxLat && minLng < maxLng ? [round4(minLat), round4(maxLat), round4(minLng), round4(maxLng)] : EDMONTON_AREA;

  const index = {
    routes,
    stops,
    heads,
    trips: tripParts.join(';'),
    routeStops: routeSequences,
    durations: patternDurations,
    departures: patternDepartures,
    patternHeads: patternHeadsigns,
    shapes: patternShapes,
    area,
  };
  const counts = {
    routes: Object.keys(routes).length,
    stops: Object.keys(stops).length,
    trips: tripInfo.size,
    patterns: Object.keys(routeSequences).length,
    shapes: Object.keys(patternShapes).length,
    departures: departureCount,
  };
  return { index, counts };
}

// The trip ids in the order they are stored, so a departure can point at one.
function tripIdsFrom(index) {
  const text = index?.trips || '';
  if (!text) return [];
  return text.split(';').map((entry) => {
    const comma = entry.indexOf(',');
    return comma < 1 ? '' : entry.slice(0, comma);
  });
}

function buildTripCodes(index) {
  const codes = new Map();
  const text = index?.trips || '';
  if (!text) return codes;
  const parts = text.split(';');
  for (let i = 0; i < parts.length; i += 1) {
    const entry = parts[i];
    const comma = entry.indexOf(',');
    if (comma < 1) continue;
    codes.set(entry.slice(0, comma), Number(entry.slice(comma + 1)));
  }
  return codes;
}

async function rows(api, query) {
  const result = await api.filter(query);
  return Array.isArray(result) ? result : result?.items || [];
}

// The newest stored build, downloaded, unzipped and parsed, ready to join against.
export async function readIndex(base44) {
  const metaRows = await rows(base44.entities.TransitIndex, {});
  const meta = metaRows.sort((a, b) => (b.version || 0) - (a.version || 0))[0];
  if (!meta?.file_url) {
    memory = null;
    return null;
  }

  // A warm isolate keeps its parsed index until the stored build changes.
  if (memory && memory.version === meta.version) return memory;

  const response = await fetch(meta.file_url, { signal: AbortSignal.timeout(20000) });
  if (!response.ok) throw new Error(`index file responded ${response.status}`);
  const compressed = new Uint8Array(await response.arrayBuffer());
  const index = JSON.parse(new TextDecoder().decode(gunzipSync(compressed)));

  memory = {
    version: meta.version,
    built_at: meta.built_at || null,
    counts: meta.counts || null,
    index,
    tripCodes: buildTripCodes(index),
    tripIds: tripIdsFrom(index),
    at: Date.now(),
  };
  return memory;
}

async function writeIndex(base44, index, counts) {
  const json = JSON.stringify({ ...index, counts });
  const version = Date.now();
  const built_at = new Date(version).toISOString();
  const compressed = gzipSync(new TextEncoder().encode(json), { level: 6 });

  // The index is far larger than an entity field may hold, so it is stored as a
  // file and the record keeps only where to find it. The record is replaced in
  // one update, so a reader sees the whole new build or the whole previous one.
  const upload = await base44.asServiceRole.integrations.Core.UploadPublicFile({
    file: new File([compressed], `ets-schedule-index-${version}.json.gz`, { type: 'application/gzip' }),
  });
  if (!upload?.file_url) throw new Error('the schedule index could not be stored');

  const record = {
    version,
    built_at,
    file_url: upload.file_url,
    bytes: compressed.length,
    source: GTFS_ZIP_URL,
    counts,
    area: index.area,
  };

  const api = base44.asServiceRole.entities.TransitIndex;
  const existing = await rows(api, {});
  if (existing.length) await api.update(existing[0].id, record);
  else await api.create(record);
  for (const extra of existing.slice(1)) await api.delete(extra.id);

  memory = null;
  return { version, built_at, bytes: compressed.length, counts };
}

// Builds the index when it is missing or a day old. A failed build throws and
// the previous index is left untouched.
export async function ensureFresh(base44, options) {
  const force = Boolean(options?.force);
  const metaRows = await rows(base44.entities.TransitIndex, {});
  const meta = metaRows.sort((a, b) => (b.version || 0) - (a.version || 0))[0];
  if (!force && meta?.file_url && Date.now() - meta.version < INDEX_TTL_MS) {
    return {
      refreshed: false,
      version: meta.version,
      built_at: meta.built_at || null,
      age_hours: Math.round(((Date.now() - meta.version) / 3600000) * 10) / 10,
      counts: meta.counts || null,
    };
  }
  const { index, counts } = await buildIndex();
  return { refreshed: true, ...(await writeIndex(base44, index, counts)) };
}

function escapeRegExp(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// Headsigns often carry the route number already ("729 Century Park", "56 Meadows"
// for route 056). The label around it supplies the route, so the number goes.
function cleanHeadsign(headsign, shortName) {
  if (!headsign) return null;
  let value = headsign.trim();
  const candidates = [];
  if (shortName) {
    candidates.push(shortName);
    const unpadded = shortName.replace(/^0+(?=\d)/, '');
    if (unpadded !== shortName) candidates.push(unpadded);
  }
  for (const candidate of candidates) {
    const stripped = value.replace(new RegExp(`^${escapeRegExp(candidate)}\\s*[-–—:]?\\s+`, 'i'), '').trim();
    if (stripped && stripped !== value) {
      value = stripped;
      break;
    }
  }
  return value || null;
}

function normalizeColor(value) {
  const raw = String(value || '')
    .trim()
    .replace(/^#/, '');
  return /^[0-9a-f]{6}$/i.test(raw) ? `#${raw}` : null;
}

// What a vehicle actually is: its route, where it is headed and which way.
function metresApart(aLat, aLng, bLat, bLng) {
  const dLat = ((bLat - aLat) * Math.PI) / 180;
  const dLng = (((bLng - aLng) * Math.PI) / 180) * Math.cos((aLat * Math.PI) / 180);
  return Math.sqrt(dLat * dLat + dLng * dLng) * 6371000;
}

function bearingOf(aLat, aLng, bLat, bLng) {
  const rad = Math.PI / 180;
  const y = Math.sin((bLng - aLng) * rad) * Math.cos(bLat * rad);
  const x =
    Math.cos(aLat * rad) * Math.sin(bLat * rad) -
    Math.sin(aLat * rad) * Math.cos(bLat * rad) * Math.cos((bLng - aLng) * rad);
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

// A vehicle whose trip is not in the schedule build is still placed honestly: the
// route's stop sequence it actually sits on, and the way it is facing, decide its
// direction. When the point does not lie on the route, nothing is claimed.
const DIRECTION_MAX_M = 220;
export function resolveDirection(index, vehicle) {
  const routeId = vehicle?.route_id;
  if (!routeId || !Number.isFinite(vehicle?.latitude) || !Number.isFinite(vehicle?.longitude)) return null;
  const bearing = Number.isFinite(vehicle?.bearing) ? vehicle.bearing : null;

  let best = null;
  for (const dir of ['0', '1']) {
    const key = `${routeId}|${dir}`;
    const sequence = index?.routeStops?.[key];
    if (!Array.isArray(sequence) || sequence.length < 2) continue;

    let nearest = { off: Infinity, at: -1 };
    sequence.forEach((stopId, at) => {
      const stop = index?.stops?.[stopId];
      if (!stop) return;
      const off = metresApart(stop[1], stop[2], vehicle.latitude, vehicle.longitude);
      if (off < nearest.off) nearest = { off, at };
    });
    if (nearest.at < 0) continue;

    // How far off the vehicle's own bearing is from the way this pattern runs.
    let turn = 0;
    if (bearing !== null) {
      const a = index?.stops?.[sequence[Math.max(0, Math.min(nearest.at, sequence.length - 2))]];
      const b = index?.stops?.[sequence[Math.max(1, Math.min(nearest.at + 1, sequence.length - 1))]];
      if (a && b) {
        const along = bearingOf(a[1], a[2], b[1], b[2]);
        turn = Math.abs(((along - bearing + 540) % 360) - 180);
      }
    }

    const score = nearest.off + turn * 8;
    if (!best || score < best.score) best = { dir, off: nearest.off, turn, score, key };
  }

  if (!best || best.off > DIRECTION_MAX_M) return null;
  return { direction: best.dir, pattern: best.key, metres: Math.round(best.off), turn: Math.round(best.turn) };
}

export function describeVehicle(index, tripCodes, vehicle) {
  const routeId = vehicle?.route_id || null;
  const route = routeId ? index?.routes?.[routeId] : null;
  const code = vehicle?.trip_id ? tripCodes?.get(vehicle.trip_id) : undefined;

  let headsign = null;
  let direction = null;
  let matched = null;
  if (Number.isFinite(code)) {
    // The trip the schedule says this vehicle is running is the authority.
    direction = code % 2 === 1 ? '1' : '0';
    headsign = index?.heads?.[Math.floor(code / 2)] || null;
    matched = 'trip';
  } else if (routeId) {
    const resolved = resolveDirection(index, vehicle);
    if (resolved) {
      direction = resolved.direction;
      headsign = index?.patternHeads?.[resolved.pattern] || null;
      matched = 'geometry';
    }
  }

  return {
    route_short: route?.[0] || routeId || null,
    route_long: route?.[1] || null,
    route_color: normalizeColor(route?.[2]),
    headsign: cleanHeadsign(headsign, route?.[0]),
    direction,
    pattern: routeId && direction !== null ? `${routeId}|${direction}` : null,
    match: matched,
  };
}

// A shape's points, put in sequence order and thinned to one every 20 m, so a
// route's road geometry stays small enough to travel with the index.
function simplifyShape(flat, maxPoints) {
  if (!flat || flat.length < 6) return [];
  const count = Math.floor(flat.length / 3);
  const order = new Array(count);
  for (let i = 0; i < count; i += 1) order[i] = i;
  order.sort((a, b) => flat[a * 3] - flat[b * 3]);

  const kept = [];
  let lastLat = null;
  let lastLng = null;
  for (const i of order) {
    const lat = flat[i * 3 + 1];
    const lng = flat[i * 3 + 2];
    if (lastLat !== null) {
      const dLat = ((lat - lastLat) * Math.PI) / 180;
      const dLng = ((lng - lastLng) * Math.PI) / 180 * Math.cos((lat * Math.PI) / 180);
      if (Math.sqrt(dLat * dLat + dLng * dLng) * 6371000 < SHAPE_MIN_GAP_M) continue;
    }
    kept.push([lat, lng]);
    lastLat = lat;
    lastLng = lng;
  }

  const tail = order[count - 1];
  const tailLat = flat[tail * 3 + 1];
  const tailLng = flat[tail * 3 + 2];
  if (kept.length && (kept[kept.length - 1][0] !== tailLat || kept[kept.length - 1][1] !== tailLng)) {
    kept.push([tailLat, tailLng]);
  }
  if (kept.length <= maxPoints) return kept;

  const step = Math.ceil(kept.length / maxPoints);
  const thinned = kept.filter((_, i) => i % step === 0);
  const last = kept[kept.length - 1];
  if (thinned[thinned.length - 1][0] !== last[0] || thinned[thinned.length - 1][1] !== last[1]) thinned.push(last);
  return thinned;
}

// The road positions of a route direction, in order, for drawing its shape.
// Older builds carry no road geometry, so the stop sequence stands in.
export function shapeFor(index, routeId, direction) {
  const shapes = index?.shapes || {};
  const wanted = direction === 0 || direction === '0' ? '0' : direction === 1 || direction === '1' ? '1' : null;
  const exact = wanted ? shapes[`${routeId}|${wanted}`] : null;
  if (exact && exact.length > 1) return exact;
  const outboundShape = shapes[`${routeId}|0`];
  const inboundShape = shapes[`${routeId}|1`];
  const road =
    outboundShape && inboundShape
      ? outboundShape.length >= inboundShape.length
        ? outboundShape
        : inboundShape
      : outboundShape || inboundShape;
  if (road && road.length > 1) return road;

  const sequences = index?.routeStops || {};
  const outbound = sequences[`${routeId}|0`];
  const inbound = sequences[`${routeId}|1`];
  const sequence = outbound && inbound ? (outbound.length >= inbound.length ? outbound : inbound) : outbound || inbound;
  if (!sequence) return [];
  const stops = index?.stops || {};
  const path = [];
  sequence.forEach((id) => {
    const stop = stops[id];
    if (stop) path.push([stop[1], stop[2]]);
  });
  return path;
}

// Every stop the network serves, as [id, name, lat, lon].
export function stopsList(index) {
  const stops = index?.stops || {};
  return Object.keys(stops).map((id) => {
    const [name, lat, lon] = stops[id];
    return [id, name, lat, lon];
  });
}

// The raw GTFS effect enum becomes a short label the map can translate.
const EFFECTS = {
  detour: 'detour',
  stop_moved: 'stop_moved',
  significant_delays: 'delay',
  no_service: 'no_service',
  reduced_service: 'reduced_service',
  additional_service: 'more_service',
  modified_service: 'modified_service',
  accessibility_issue: 'accessibility',
};

export function effectKey(raw) {
  return EFFECTS[raw] || null;
}

export function insideArea(area, lat, lng) {
  const box = Array.isArray(area) && area.length === 4 ? area : EDMONTON_AREA;
  return lat >= box[0] && lat <= box[1] && lng >= box[2] && lng <= box[3];
}