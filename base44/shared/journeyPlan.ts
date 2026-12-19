// A simple journey planner over the daily schedule index: direct routes first,
// then at most one transfer, with walking legs estimated from straight-line
// distance. Every departure and arrival comes from the schedule the city
// publishes, so nothing on the timeline is a guess.

const WALK_MPS = (4.8 * 1000) / 3600;
const MAX_WALK_M = 900;
const TRANSFER_BUFFER_S = 120;
const HORIZON_S = 2 * 60 * 60;
const MAX_OPTIONS = 4;
const DAY_S = 24 * 60 * 60;
const MAX_TRANSFER_CANDIDATES = 600;
const EVENING_S = 20 * 60 * 60;

function haversine(lat1, lon1, lat2, lon2) {
  const radius = 6371000;
  const toRad = (value) => (value * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * radius * Math.asin(Math.min(1, Math.sqrt(a)));
}

export function walkSeconds(metres) {
  return Math.max(60, Math.round(metres / WALK_MPS));
}

// Alberta runs on Mountain Time: MST (UTC-7) all winter and MDT (UTC-6) from the
// second Sunday in March to the first Sunday in November. The rule is applied
// here directly, so a schedule time never depends on the runtime's timezone data.
function nthSunday(year, month, nth) {
  const firstDay = new Date(Date.UTC(year, month, 1)).getUTCDay();
  return 1 + ((7 - firstDay) % 7) + (nth - 1) * 7;
}

function albertaOffsetHours(date) {
  const year = date.getUTCFullYear();
  const startsAt = Date.UTC(year, 2, nthSunday(year, 2, 2), 9);
  const endsAt = Date.UTC(year, 10, nthSunday(year, 10, 1), 8);
  const at = date.getTime();
  return at >= startsAt && at < endsAt ? -6 : -7;
}

// Seconds since midnight, read the way the schedule writes them, so the times on
// the timeline are Edmonton local without a timezone ever entering the client.
function clockLabel(seconds) {
  const wrapped = ((Math.round(seconds) % DAY_S) + DAY_S) % DAY_S;
  const hours = Math.floor(wrapped / 3600);
  const minutes = Math.floor((wrapped % 3600) / 60);
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

export function edmontonSeconds(date = new Date()) {
  const shifted = new Date(date.getTime() + albertaOffsetHours(date) * 60 * 60 * 1000);
  return shifted.getUTCHours() * 3600 + shifted.getUTCMinutes() * 60 + shifted.getUTCSeconds();
}

function stopPoint(index, stopId) {
  const stop = index?.stops?.[stopId];
  if (!stop) return { id: stopId, name: stopId, lat: null, lng: null };
  return { id: stopId, name: stop[0], lat: stop[1], lng: stop[2] };
}

// GTFS says 1 for accessible and 2 for not, and nothing at all when the agency
// has no information. Only those two values are ever shown to a rider.
function wheelchairOf(index, key) {
  const value = index?.patternWheelchair?.[key];
  return value === 1 || value === 2 ? value : null;
}

function routeOf(index, key) {
  const routeId = key.slice(0, key.lastIndexOf('|'));
  const route = index?.routes?.[routeId] || null;
  const color = String(route?.[2] || '').replace(/^#/, '');
  return {
    route_id: routeId,
    route_short: route?.[0] || routeId,
    route_long: route?.[1] || null,
    route_color: /^[0-9a-f]{6}$/i.test(color) ? `#${color}` : null,
    wheelchair_accessible: wheelchairOf(index, key),
  };
}

// The stops of a ride, in the order the bus calls at them, each with the time the
// published timetable has it there (counted from the departure at the board stop).
function rideStops(index, key, from, to, departAt) {
  const sequence = index?.routeStops?.[key] || [];
  const offsets = index?.durations?.[key] || [];
  const base = Number.isFinite(departAt) && Number.isFinite(offsets[from]) ? departAt - offsets[from] : null;
  const list = [];
  for (let i = from; i <= to && i < sequence.length; i += 1) {
    const stop = stopPoint(index, sequence[i]);
    if (base !== null && Number.isFinite(offsets[i])) stop.at = clockLabel(base + offsets[i]);
    list.push(stop);
  }
  return list;
}

function boardLeg(index, key, stopId, departAt, tripId) {
  return {
    kind: 'board',
    stop: stopPoint(index, stopId),
    ...routeOf(index, key),
    headsign: index?.patternHeads?.[key] || null,
    pattern: key,
    depart_at: clockLabel(departAt),
    trip_id: tripId,
  };
}

function walkLeg(minutes, metres, fromName, toName) {
  return { kind: 'walk', minutes, metres: Math.round(metres), from_name: fromName, to_name: toName };
}

// Stop names are cross streets ("118 Avenue & 101 Street"), so a street name, a
// house number or an avenue all reach the right stop once abbreviations are
// spelled out the same way on both sides.
const STREET_WORDS = {
  ave: 'avenue', av: 'avenue', aven: 'avenue', avene: 'avenue', avenu: 'avenue',
  st: 'street', str: 'street',
  rd: 'road', blvd: 'boulevard', boul: 'boulevard', dr: 'drive', cres: 'crescent',
  cr: 'crescent', pl: 'place', ln: 'lane', wy: 'way', hwy: 'highway', pk: 'park',
  ctr: 'centre', terr: 'terrace', sq: 'square', gr: 'grove', gdns: 'gardens',
  gt: 'gate', cl: 'close', pt: 'point', tc: 'transit centre',
};

function normalizeText(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .split(' ')
    .filter(Boolean)
    .map((token) => STREET_WORDS[token] || token)
    .join(' ');
}

// Every stop the network serves that matches the query by name, street or
// address, best match first, so the destination field can search the schedule.
export function searchStops(index, query, limit = 8) {
  const stops = index?.stops || {};
  const needle = normalizeText(query);
  if (needle.length < 2) return [];
  const words = needle.split(' ').filter((word) => word.length > 1 || /\d/.test(word));
  const matches = [];
  Object.keys(stops).forEach((id) => {
    const [name, lat, lng] = stops[id];
    const hay = normalizeText(name);
    if (!hay) return;
    const at = hay.indexOf(needle);
    const everyWord = words.length > 0 && words.every((word) => hay.includes(word));
    if (at < 0 && !everyWord) return;
    matches.push({ id, name, lat, lng, rank: at === 0 ? 0 : at > 0 ? 1 : 2, length: hay.length });
  });
  matches.sort((a, b) => a.rank - b.rank || a.length - b.length);
  return matches.slice(0, limit).map(({ id, name, lat, lng }) => ({ id, name, lat, lng }));
}

function stopsNear(index, point) {
  const out = new Map();
  const stops = index?.stops || {};
  Object.keys(stops).forEach((id) => {
    const [name, lat, lng] = stops[id];
    const metres = haversine(point.lat, point.lng, lat, lng);
    if (metres > MAX_WALK_M) return;
    out.set(id, { id, name, lat, lng, metres });
  });
  return out;
}

// Which patterns call at which stop, built once per loaded index.
const patternCache = new WeakMap();
function patternsByStop(index) {
  const cached = patternCache.get(index);
  if (cached) return cached;
  const map = new Map();
  const sequences = index?.routeStops || {};
  Object.keys(sequences).forEach((key) => {
    sequences[key].forEach((stopId) => {
      let list = map.get(stopId);
      if (!list) {
        list = [];
        map.set(stopId, list);
      }
      list.push(key);
    });
  });
  patternCache.set(index, map);
  return map;
}

// A coarse grid of the stops, so "which stops are at this station" is a few map
// lookups instead of a scan of all 6,848 of them.
const gridCache = new WeakMap();
function stopGrid(index) {
  const cached = gridCache.get(index);
  if (cached) return cached;
  const cell = 0.002;
  const cells = new Map();
  const stops = index?.stops || {};
  Object.keys(stops).forEach((id) => {
    const [, lat, lng] = stops[id];
    const key = `${Math.floor(lat / cell)}:${Math.floor(lng / cell)}`;
    let list = cells.get(key);
    if (!list) {
      list = [];
      cells.set(key, list);
    }
    list.push(id);
  });
  const cache = { cells, near: new Map(), cell };
  gridCache.set(index, cache);
  return cache;
}

// Stops a rider can reach without leaving the station: a rail platform and the
// bus bays beside it share a place but never the same stop id, so a transfer
// between them is a few steps, not a missing connection.
function stopsAtSamePlace(index, stopId, metres = 150) {
  const grid = stopGrid(index);
  const cached = grid.near.get(stopId);
  if (cached) return cached;
  const stop = index?.stops?.[stopId];
  if (!stop) return [stopId];
  const [, lat, lng] = stop;
  const out = [stopId];
  const latCell = Math.floor(lat / grid.cell);
  const lngCell = Math.floor(lng / grid.cell);
  for (let dy = -2; dy <= 2; dy += 1) {
    for (let dx = -2; dx <= 2; dx += 1) {
      const list = grid.cells.get(`${latCell + dy}:${lngCell + dx}`) || [];
      for (const id of list) {
        if (id === stopId) continue;
        const other = index.stops[id];
        if (haversine(lat, lng, other[1], other[2]) <= metres) out.push(id);
      }
    }
  }
  grid.near.set(stopId, out);
  return out;
}

// The scheduled departure to take from this stop inside [ready, limit]: the
// first one a rider can still catch, or the last one that fits the window when
// the search reads backwards from an arrival time.
function nextDeparture(index, key, stopIndex, ready, pick = 'first', limit = ready + HORIZON_S) {
  const deps = index?.departures?.[key];
  const times = index?.durations?.[key];
  if (!Array.isArray(deps) || deps.length < 2 || !Array.isArray(times)) return null;
  const offset = times[stopIndex];
  if (!Number.isFinite(offset)) return null;
  let found = null;
  for (let i = 0; i < deps.length; i += 2) {
    const first = deps[i];
    if (!Number.isFinite(first)) continue;
    let at = first + offset;
    if (at < ready) at += DAY_S;
    if (at < ready || at > limit) continue;
    if (pick === 'last') {
      found = { at, trip: deps[i + 1] };
      continue;
    }
    return { at, trip: deps[i + 1] };
  }
  return found;
}

function buildDirect(index, tripIds, best, from, to, now, waitBase) {
  const times = index.durations[best.key];
  const sequence = index.routeStops[best.key];
  const alight = stopPoint(index, sequence[best.j]);
  const board = stopPoint(index, best.board.id);
  const walkS = walkSeconds(best.board.metres);
  const finalMetres = haversine(alight.lat, alight.lng, to.lat, to.lng);
  const finalS = walkSeconds(finalMetres);
  const tripId = tripIds?.[best.dep.trip] || null;
  const rideS = times[best.j] - times[best.i];

  const legs = [
    walkLeg(Math.max(1, Math.round(walkS / 60)), best.board.metres, from.name || 'Start', board.name),
    boardLeg(index, best.key, best.board.id, best.dep.at, tripId),
    {
      kind: 'ride',
      minutes: Math.max(1, Math.round(rideS / 60)),
      stop_count: best.j - best.i,
      stops: rideStops(index, best.key, best.i, best.j, best.dep.at),
      pattern: best.key,
      trip_id: tripId,
      wheelchair_accessible: wheelchairOf(index, best.key),
      arrive_at: clockLabel(best.dep.at + rideS),
    },
  ];
  if (finalS > 60) {
    legs.push(walkLeg(Math.max(1, Math.round(finalS / 60)), finalMetres, alight.name, to.name || 'Destination'));
  }

  const arrive = best.dep.at + rideS + finalS;
  const depart = best.dep.at - walkS;
  return {
    kind: 'direct',
    sig: `d:${best.key}:${best.i}:${best.j}`,
    arrive,
    depart,
    total_minutes: Math.max(1, Math.round((arrive - depart) / 60)),
    arrive_at: clockLabel(arrive),
    depart_at: clockLabel(best.dep.at),
    wait_minutes:
      waitBase === null ? 0 : Math.max(0, Math.round((best.dep.at - (waitBase + walkS)) / 60)),
    legs,
  };
}

function buildTransfer(index, tripIds, found, from, to, now, waitBase) {
  const timesA = index.durations[found.a.key];
  const timesB = index.durations[found.b.key];
  const board = stopPoint(index, found.a.board.id);
  const transfer = stopPoint(index, found.transferStop);
  const alight = stopPoint(index, index.routeStops[found.b.key][found.b.jB]);
  const tripA = tripIds?.[found.a.dep.trip] || null;
  const tripB = tripIds?.[found.b.dep.trip] || null;
  const walkS = walkSeconds(found.a.board.metres);
  const finalMetres = haversine(alight.lat, alight.lng, to.lat, to.lng);
  const finalS = walkSeconds(finalMetres);
  const rideA = timesA[found.a.k] - timesA[found.a.i];
  const rideB = timesB[found.b.jB] - timesB[found.b.kB];

  const legs = [
    walkLeg(Math.max(1, Math.round(walkS / 60)), found.a.board.metres, from.name || 'Start', board.name),
    boardLeg(index, found.a.key, found.a.board.id, found.a.dep.at, tripA),
    {
      kind: 'ride',
      minutes: Math.max(1, Math.round(rideA / 60)),
      stop_count: found.a.k - found.a.i,
      stops: rideStops(index, found.a.key, found.a.i, found.a.k, found.a.dep.at),
      pattern: found.a.key,
      trip_id: tripA,
      wheelchair_accessible: wheelchairOf(index, found.a.key),
      arrive_at: clockLabel(found.a.dep.at + rideA),
    },
    {
      ...boardLeg(index, found.b.key, found.b.board || found.transferStop, found.b.dep.at, tripB),
      transfer_from: transfer.name,
    },
    {
      kind: 'ride',
      minutes: Math.max(1, Math.round(rideB / 60)),
      stop_count: found.b.jB - found.b.kB,
      stops: rideStops(index, found.b.key, found.b.kB, found.b.jB, found.b.dep.at),
      pattern: found.b.key,
      trip_id: tripB,
      wheelchair_accessible: wheelchairOf(index, found.b.key),
      arrive_at: clockLabel(found.b.dep.at + rideB),
    },
  ];
  if (finalS > 60) {
    legs.push(walkLeg(Math.max(1, Math.round(finalS / 60)), finalMetres, alight.name, to.name || 'Destination'));
  }

  const arrive = found.arrive + finalS;
  const depart = found.a.dep.at - walkS;
  return {
    kind: 'transfer',
    sig: `t:${found.a.key}:${found.b.key}:${found.b.jB}`,
    arrive,
    depart,
    total_minutes: Math.max(1, Math.round((arrive - depart) / 60)),
    arrive_at: clockLabel(arrive),
    depart_at: clockLabel(found.a.dep.at),
    wait_minutes:
      waitBase === null ? 0 : Math.max(0, Math.round((found.a.dep.at - (waitBase + walkS)) / 60)),
    legs,
  };
}

export function planJourney(index, tripIds, request) {
  const from = { lat: Number(request?.from?.lat), lng: Number(request?.from?.lng), name: request?.from?.name };
  const to = { lat: Number(request?.to?.lat), lng: Number(request?.to?.lng), name: request?.to?.name };
  if (![from.lat, from.lng, to.lat, to.lng].every((value) => Number.isFinite(value))) {
    return { options: [] };
  }

  // Leaving at a time, arriving by one, or catching the last of the evening: the
  // clock is Edmonton's, whatever the caller's device says.
  const requestClock = Number.isFinite(Number(request?.clock)) ? Number(request.clock) : null;
  const mode = request?.mode === 'arrive' || request?.mode === 'last' ? request.mode : 'leave';
  const now = requestClock ?? (Number.isFinite(Number(request?.now)) ? Number(request.now) : edmontonSeconds());
  const searchReady = mode === 'arrive' ? Math.max(0, now - HORIZON_S) : now;

  const boardStops = stopsNear(index, from);
  const alightStops = stopsNear(index, to);
  const sequences = index?.routeStops || {};
  const durations = index?.durations || {};
  const found = [];

  // The departure to take from a stop for a ride ending at stop j: the first
  // catchable one when leaving at a time, the last that still lands on time when
  // arriving by one, and the final one of the evening for Last.
  const chooseDeparture = (key, i, j, ready) => {
    const times = durations[key];
    if (!Array.isArray(times)) return null;
    if (mode === 'arrive') {
      const stop = index?.stops?.[sequences[key]?.[j]];
      const finalS = stop ? walkSeconds(haversine(stop[1], stop[2], to.lat, to.lng)) : 0;
      const latest = now - (times[j] - times[i]) - finalS;
      if (latest < ready) return null;
      return nextDeparture(index, key, i, ready, 'last', latest);
    }
    if (mode === 'last') {
      // The evening's final departures, never the owl service after midnight.
      const from_ = Math.max(ready, EVENING_S);
      return nextDeparture(index, key, i, from_, 'last', DAY_S - 1);
    }
    return nextDeparture(index, key, i, ready, 'first', ready + HORIZON_S);
  };
  const waitBase = mode === 'leave' ? now : null;

  // Walking the whole way is always an option when it is close enough. Arriving
  // by a time means leaving earlier, so the walk still lands on time.
  const directMetres = haversine(from.lat, from.lng, to.lat, to.lng);
  if (directMetres <= MAX_WALK_M && mode !== 'last') {
    const walkS = walkSeconds(directMetres);
    const walkDepart = mode === 'arrive' ? now - walkS : now;
    found.push({
      kind: 'walk',
      sig: 'walk',
      arrive: walkDepart + walkS,
      depart: walkDepart,
      total_minutes: Math.max(1, Math.round(walkS / 60)),
      arrive_at: clockLabel(walkDepart + walkS),
      depart_at: clockLabel(walkDepart),
      wait_minutes: 0,
      legs: [
        walkLeg(Math.max(1, Math.round(walkS / 60)), directMetres, from.name || 'Start', to.name || 'Destination'),
      ],
    });
  }

  if (boardStops.size > 0 && alightStops.size > 0) {
    // One bus all the way.
    Object.keys(sequences).forEach((key) => {
      const sequence = sequences[key];
      const times = durations[key];
      if (!Array.isArray(sequence) || !Array.isArray(times) || times.length !== sequence.length) return;
      let best = null;
      boardStops.forEach((board) => {
        const i = sequence.indexOf(board.id);
        if (i < 0 || i >= sequence.length - 1) return;
        let j = -1;
        for (let k = i + 1; k < sequence.length; k += 1) {
          if (alightStops.has(sequence[k])) {
            j = k;
            break;
          }
        }
        if (j < 0) return;
        const dep = chooseDeparture(key, i, j, searchReady + walkSeconds(board.metres));
        if (!dep) return;
        const arrive = dep.at + (times[j] - times[i]);
        // Leaving at a time keeps the soonest arrival; arriving by one keeps the
        // latest departure that still lands in time.
        const better =
          !best ||
          (mode === 'arrive' ? arrive > best.arrive : mode === 'last' ? dep.at > best.dep.at : arrive < best.arrive);
        if (better) best = { key, i, j, board, dep, arrive };
      });
      if (best) found.push(buildDirect(index, tripIds, best, from, to, now, waitBase));
    });

    // One transfer at a shared stop.
    const byStop = patternsByStop(index);
    const boardPatterns = new Set();
    boardStops.forEach((board) => {
      (byStop.get(board.id) || []).forEach((key) => boardPatterns.add(key));
    });

    let candidates = 0;
    boardPatterns.forEach((keyA) => {
      if (candidates >= MAX_TRANSFER_CANDIDATES) return;
      const seqA = sequences[keyA];
      const timesA = durations[keyA];
      if (!Array.isArray(seqA) || !Array.isArray(timesA)) return;

      let start = null;
      boardStops.forEach((board) => {
        const i = seqA.indexOf(board.id);
        if (i < 0 || i >= seqA.length - 2) return;
        if (!start || board.metres < start.board.metres) start = { i, board };
      });
      if (!start) return;

      const readyA = searchReady + walkSeconds(start.board.metres);

      for (let k = start.i + 1; k < seqA.length - 1; k += 1) {
        if (candidates >= MAX_TRANSFER_CANDIDATES) break;
        const transferStop = seqA[k];
        // Each possible transfer stop gets its own departure, so an arrival
        // deadline can still be met by boarding a little earlier.
        const depA = chooseDeparture(keyA, start.i, k, readyA);
        if (!depA) continue;
        const arriveK = depA.at + (timesA[k] - timesA[start.i]);
        const onwards = [];
        stopsAtSamePlace(index, transferStop).forEach((nearId) => {
          (byStop.get(nearId) || []).forEach((key) => {
            if (key !== keyA) onwards.push([key, nearId]);
          });
        });
        for (const [keyB, boardB] of onwards) {
          const seqB = sequences[keyB];
          const timesB = durations[keyB];
          if (!Array.isArray(seqB) || !Array.isArray(timesB)) continue;
          const kB = seqB.indexOf(boardB);
          if (kB < 0 || kB >= seqB.length - 1) continue;
          let jB = -1;
          for (let m = kB + 1; m < seqB.length; m += 1) {
            if (alightStops.has(seqB[m])) {
              jB = m;
              break;
            }
          }
          if (jB < 0) continue;
          const depB = chooseDeparture(keyB, kB, jB, arriveK + TRANSFER_BUFFER_S);
          if (!depB) continue;
          candidates += 1;
          found.push(
            buildTransfer(
              index,
              tripIds,
              {
                a: { key: keyA, i: start.i, k, board: start.board, dep: depA },
                b: { key: keyB, kB, jB, dep: depB, board: boardB },
                transferStop,
                arrive: depB.at + (timesB[jB] - timesB[kB]),
              },
              from,
              to,
              now,
              waitBase
            )
          );
          break;
        }
      }
    });
  }

  // Arriving by a time keeps only the journeys that land in time, latest first.
  const inTime = mode === 'arrive' ? found.filter((option) => option.arrive <= now + 30) : found;
  if (mode === 'last') inTime.sort((a, b) => b.depart - a.depart);
  // The quickest way to land in time comes first, then the latest arrival.
  else if (mode === 'arrive') inTime.sort((a, b) => a.total_minutes - b.total_minutes || b.arrive - a.arrive);
  else inTime.sort((a, b) => a.arrive - b.arrive);

  const seen = new Set();
  const options = [];
  inTime.forEach((option) => {
    if (seen.has(option.sig)) return;
    seen.add(option.sig);
    options.push(option);
  });

  return { options: options.slice(0, MAX_OPTIONS), now: clockLabel(now), mode };
}

// The next few departures of one route direction from one stop, after a given
// clock time, taken from the same schedule the journey was planned from. These
// are the city's scheduled times, never a prediction.
export function nextDeparturesAt(index, tripIds, pattern, stopId, after, limit = 3) {
  const sequence = index?.routeStops?.[pattern];
  const deps = index?.departures?.[pattern];
  const times = index?.durations?.[pattern];
  if (!Array.isArray(sequence) || !Array.isArray(deps) || !Array.isArray(times)) return [];
  const stopIndex = sequence.indexOf(stopId);
  if (stopIndex < 0) return [];
  const offset = times[stopIndex];
  if (!Number.isFinite(offset)) return [];

  const start = Number(after);
  if (!Number.isFinite(start)) return [];

  const out = [];
  for (let i = 0; i < deps.length && out.length < limit; i += 2) {
    const first = deps[i];
    if (!Number.isFinite(first)) continue;
    // Times keep counting past midnight in the schedule, so a departure that has
    // already gone today is simply skipped, and the sorted list ends the search.
    const at = first + offset;
    if (at <= start) continue;
    if (at > start + HORIZON_S) break;
    // Several trips can leave at the same minute: the rider only needs the time.
    if (out.length && out[out.length - 1].at === at) continue;
    out.push({
      at,
      depart_at: clockLabel(at),
      trip_id: tripIds?.[deps[i + 1]] || null,
    });
  }
  return out;
}