// A journey planner over the daily schedule index: direct routes first, then one
// and two transfers, with walking legs estimated from straight-line distance.
// Every departure and arrival comes from the schedule the city publishes, so
// nothing on the list is a guess.

const WALK_MPS = (4.8 * 1000) / 3600;
const MAX_WALK_M = 900;
// Walking the whole way is only offered for a trip a person would really walk.
const MAX_WALK_ONLY_M = 4000;
const TRANSFER_BUFFER_S = 120;
const HORIZON_S = 2 * 60 * 60;
const MAX_OPTIONS = 6;
// Up to two departures of the same set of routes, so a frequent direct bus cannot
// crowd out the transfer alternatives.
const MAX_PER_PATTERN = 2;
const DEPARTURES_PER_PATTERN = 3;
const DAY_S = 24 * 60 * 60;
const MAX_TRANSFER_CANDIDATES = 400;
const MAX_TWO_TRANSFER_CANDIDATES = 200;
const MAX_TWO_TRANSFER_OPS = 40000;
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

function routeOf(index, key) {
  const routeId = key.slice(0, key.lastIndexOf('|'));
  const route = index?.routes?.[routeId] || null;
  const color = String(route?.[2] || '').replace(/^#/, '');
  return {
    route_id: routeId,
    route_short: route?.[0] || routeId,
    route_long: route?.[1] || null,
    route_color: /^[0-9a-f]{6}$/i.test(color) ? `#${color}` : null,
  };
}

function rideStops(index, key, from, to, departAt) {
  const sequence = index?.routeStops?.[key] || [];
  const times = index?.durations?.[key];
  const start = Array.isArray(times) ? times[from] : null;
  const list = [];
  for (let i = from; i <= to && i < sequence.length; i += 1) {
    const point = stopPoint(index, sequence[i]);
    // The timetable's own time at this stop. A live position measured against it
    // is a real delay, not an average.
    if (Number.isFinite(departAt) && Number.isFinite(start) && Number.isFinite(times[i])) {
      point.sec = Math.round(departAt + (times[i] - start));
    }
    list.push(point);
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

// Every stop the network serves whose name contains the query, closest match
// first, so the destination field can search the schedule itself.
export function searchStops(index, query, limit = 8) {
  const stops = index?.stops || {};
  const needle = String(query || '').trim().toLowerCase();
  if (needle.length < 2) return [];
  const matches = [];
  Object.keys(stops).forEach((id) => {
    const [name, lat, lng] = stops[id];
    const at = String(name || '').toLowerCase().indexOf(needle);
    if (at < 0) return;
    matches.push({ id, name, lat, lng, rank: at === 0 ? 0 : 1, length: String(name).length });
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

// The next few departures a rider can still catch, so the same route can be
// offered at the following times as well as the first one.
function departureList(index, key, stopIndex, ready, count) {
  const out = [];
  const deps = index?.departures?.[key];
  const times = index?.durations?.[key];
  if (!Array.isArray(deps) || deps.length < 2 || !Array.isArray(times)) return out;
  const offset = times[stopIndex];
  if (!Number.isFinite(offset)) return out;
  const limit = ready + HORIZON_S;
  for (let i = 0; i < deps.length && out.length < count; i += 2) {
    const first = deps[i];
    if (!Number.isFinite(first)) continue;
    let at = first + offset;
    if (at < ready) at += DAY_S;
    if (at < ready || at > limit) continue;
    out.push({ at, trip: deps[i + 1] });
  }
  return out;
}

// One journey from any number of rides: the walk to the first stop, each bus and
// the ride on it, any transfer between them, and the final walk. Every leg keeps
// its own timetable time, so the detail view and the live feed line up.
function buildJourney(index, tripIds, rides, from, to, waitBase) {
  const first = rides[0];
  const last = rides[rides.length - 1];
  const lastTimes = index.durations[last.key];
  const board = stopPoint(index, first.board.id);
  const alight = stopPoint(index, index.routeStops[last.key][last.j]);
  const walkS = walkSeconds(first.board.metres);
  const finalMetres = haversine(alight.lat, alight.lng, to.lat, to.lng);
  const finalS = walkSeconds(finalMetres);

  const legs = [
    walkLeg(Math.max(1, Math.round(walkS / 60)), first.board.metres, from.name || 'Start', board.name),
  ];

  rides.forEach((ride) => {
    const times = index.durations[ride.key];
    const tripId = tripIds?.[ride.dep.trip] || null;
    const entry = boardLeg(index, ride.key, ride.board.id, ride.dep.at, tripId);
    if (ride.transferFrom) entry.transfer_from = ride.transferFrom;
    legs.push(entry);
    const rideS = times[ride.j] - times[ride.i];
    legs.push({
      kind: 'ride',
      minutes: Math.max(1, Math.round(rideS / 60)),
      stop_count: ride.j - ride.i,
      stops: rideStops(index, ride.key, ride.i, ride.j, ride.dep.at),
      pattern: ride.key,
      trip_id: tripId,
      arrive_at: clockLabel(ride.dep.at + rideS),
    });
  });

  if (finalS > 60) {
    legs.push(walkLeg(Math.max(1, Math.round(finalS / 60)), finalMetres, alight.name, to.name || 'Destination'));
  }

  const arrive = last.dep.at + (lastTimes[last.j] - lastTimes[last.i]) + finalS;
  const depart = first.dep.at - walkS;
  return {
    kind: rides.length === 1 ? 'direct' : 'transfer',
    transfers: rides.length - 1,
    sig: rides.map((ride) => `${ride.key}:${ride.i}:${ride.j}:${Math.round(ride.dep.at)}`).join('>'),
    arrive,
    depart,
    total_minutes: Math.max(1, Math.round((arrive - depart) / 60)),
    arrive_at: clockLabel(arrive),
    depart_at: clockLabel(depart),
    board_at: clockLabel(first.dep.at),
    wait_minutes:
      waitBase === null ? 0 : Math.max(0, Math.round((first.dep.at - (waitBase + walkS)) / 60)),
    walk_minutes: Math.round((walkS + (finalS > 60 ? finalS : 0)) / 60),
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
  // arriving by one, and the final one of the evening for Last. A hop that ends at
  // a transfer has no walk to the destination, so only the last one subtracts it.
  const chooseDeparture = (key, i, j, ready, final = true) => {
    const times = durations[key];
    if (!Array.isArray(times)) return null;
    if (mode === 'arrive') {
      const stop = final ? index?.stops?.[sequences[key]?.[j]] : null;
      const finalS = stop ? walkSeconds(haversine(stop[1], stop[2], to.lat, to.lng)) : 0;
      const latest = now - (times[j] - times[i]) - finalS;
      if (latest < ready) return null;
      // A hop that ends at a transfer takes the earliest bus, so the connection
      // after it is still catchable; the last ride takes the latest one that
      // still lands on time.
      if (!final) return nextDeparture(index, key, i, ready, 'first', ready + HORIZON_S);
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
  if (directMetres <= MAX_WALK_ONLY_M && mode !== 'last') {
    const walkS = walkSeconds(directMetres);
    const walkDepart = mode === 'arrive' ? now - walkS : now;
    found.push({
      kind: 'walk',
      transfers: 0,
      sig: 'walk',
      arrive: walkDepart + walkS,
      depart: walkDepart,
      total_minutes: Math.max(1, Math.round(walkS / 60)),
      arrive_at: clockLabel(walkDepart + walkS),
      depart_at: clockLabel(walkDepart),
      board_at: null,
      wait_minutes: 0,
      walk_minutes: Math.max(1, Math.round(walkS / 60)),
      legs: [
        walkLeg(Math.max(1, Math.round(walkS / 60)), directMetres, from.name || 'Start', to.name || 'Destination'),
      ],
    });
  }

  if (boardStops.size > 0 && alightStops.size > 0) {
    // One bus all the way, at the first departure and the next ones after it.
    const bestPerPattern = new Map();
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
      if (best) bestPerPattern.set(key, best);
    });

    bestPerPattern.forEach((best) => {
      const ready = searchReady + walkSeconds(best.board.metres);
      const departures =
        mode === 'leave' ? departureList(index, best.key, best.i, ready, DEPARTURES_PER_PATTERN) : [best.dep];
      departures.forEach((dep) => {
        found.push(
          buildJourney(
            index,
            tripIds,
            [{ key: best.key, board: best.board, i: best.i, j: best.j, dep }],
            from,
            to,
            waitBase
          )
        );
      });
    });

    const byStop = patternsByStop(index);
    const boardPatterns = new Set();
    boardStops.forEach((board) => {
      (byStop.get(board.id) || []).forEach((key) => boardPatterns.add(key));
    });

    // One transfer at a shared stop.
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
        const depA = chooseDeparture(keyA, start.i, k, readyA, false);
        if (!depA) continue;
        const arriveK = depA.at + (timesA[k] - timesA[start.i]);
        const onwards = [];
        stopsAtSamePlace(index, transferStop).forEach((nearId) => {
          (byStop.get(nearId) || []).forEach((key) => {
            if (key !== keyA) onwards.push([key, nearId]);
          });
        });
        // Two onward patterns per transfer stop, so one busy route does not hide
        // the alternatives that leave from the same place.
        let taken = 0;
        for (const [keyB, boardB] of onwards) {
          if (taken >= 2) break;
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
          taken += 1;
          found.push(
            buildJourney(
              index,
              tripIds,
              [
                { key: keyA, board: start.board, i: start.i, j: k, dep: depA },
                {
                  key: keyB,
                  board: { id: boardB, metres: 0 },
                  i: kB,
                  j: jB,
                  dep: depB,
                  transferFrom: stopPoint(index, transferStop).name,
                },
              ],
              from,
              to,
              waitBase
            )
          );
        }
      }
    });

    // Two transfers, bounded so a busy network still answers quickly.
    if (mode !== 'last') {
      let twoCount = 0;
      let ops = 0;
      boardPatterns.forEach((keyA) => {
        if (twoCount >= MAX_TWO_TRANSFER_CANDIDATES || ops >= MAX_TWO_TRANSFER_OPS) return;
        const seqA = sequences[keyA];
        const timesA = durations[keyA];
        if (!Array.isArray(seqA) || !Array.isArray(timesA)) return;

        let start = null;
        boardStops.forEach((board) => {
          const i = seqA.indexOf(board.id);
          if (i < 0 || i >= seqA.length - 3) return;
          if (!start || board.metres < start.board.metres) start = { i, board };
        });
        if (!start) return;

        const readyA = searchReady + walkSeconds(start.board.metres);

        for (let k = start.i + 1; k < seqA.length - 2; k += 1) {
          if (twoCount >= MAX_TWO_TRANSFER_CANDIDATES || ops >= MAX_TWO_TRANSFER_OPS) break;
          ops += 1;
          const firstStop = seqA[k];
          const depA = chooseDeparture(keyA, start.i, k, readyA, false);
          if (!depA) continue;
          const arriveK = depA.at + (timesA[k] - timesA[start.i]);

          const seconds = [];
          stopsAtSamePlace(index, firstStop).forEach((nearId) => {
            (byStop.get(nearId) || []).forEach((key) => {
              if (key !== keyA) seconds.push([key, nearId]);
            });
          });

          for (const [keyB, boardB] of seconds.slice(0, 6)) {
            if (twoCount >= MAX_TWO_TRANSFER_CANDIDATES || ops >= MAX_TWO_TRANSFER_OPS) break;
            const seqB = sequences[keyB];
            const timesB = durations[keyB];
            if (!Array.isArray(seqB) || !Array.isArray(timesB)) continue;
            const kB = seqB.indexOf(boardB);
            if (kB < 0 || kB >= seqB.length - 2) continue;

            for (let m = kB + 1; m < seqB.length - 1; m += 1) {
              if (twoCount >= MAX_TWO_TRANSFER_CANDIDATES || ops >= MAX_TWO_TRANSFER_OPS) break;
              ops += 1;
              const secondStop = seqB[m];
              const depB = chooseDeparture(keyB, kB, m, arriveK + TRANSFER_BUFFER_S, false);
              if (!depB) continue;
              const arriveM = depB.at + (timesB[m] - timesB[kB]);

              const thirds = [];
              stopsAtSamePlace(index, secondStop).forEach((nearId) => {
                (byStop.get(nearId) || []).forEach((key) => {
                  if (key !== keyA && key !== keyB) thirds.push([key, nearId]);
                });
              });

              let taken = 0;
              for (const [keyC, boardC] of thirds.slice(0, 6)) {
                const seqC = sequences[keyC];
                const timesC = durations[keyC];
                if (!Array.isArray(seqC) || !Array.isArray(timesC)) continue;
                const kC = seqC.indexOf(boardC);
                if (kC < 0 || kC >= seqC.length - 1) continue;
                let jC = -1;
                for (let n = kC + 1; n < seqC.length; n += 1) {
                  if (alightStops.has(seqC[n])) {
                    jC = n;
                    break;
                  }
                }
                if (jC < 0) continue;
                const depC = chooseDeparture(keyC, kC, jC, arriveM + TRANSFER_BUFFER_S);
                if (!depC) continue;
                twoCount += 1;
                found.push(
                  buildJourney(
                    index,
                    tripIds,
                    [
                      { key: keyA, board: start.board, i: start.i, j: k, dep: depA },
                      {
                        key: keyB,
                        board: { id: boardB, metres: 0 },
                        i: kB,
                        j: m,
                        dep: depB,
                        transferFrom: stopPoint(index, firstStop).name,
                      },
                      {
                        key: keyC,
                        board: { id: boardC, metres: 0 },
                        i: kC,
                        j: jC,
                        dep: depC,
                        transferFrom: stopPoint(index, secondStop).name,
                      },
                    ],
                    from,
                    to,
                    waitBase
                  )
                );
                taken += 1;
                if (taken >= 1) break;
              }
              if (taken > 0) break;
            }
          }
        }
      });
    }
  }

  // Arriving by a time keeps only the journeys that land in time, latest first.
  const inTime = mode === 'arrive' ? found.filter((option) => option.arrive <= now + 30) : found;
  if (mode === 'last') inTime.sort((a, b) => b.depart - a.depart);
  // The quickest way to land in time comes first, then the latest arrival.
  else if (mode === 'arrive') inTime.sort((a, b) => a.total_minutes - b.total_minutes || b.arrive - a.arrive);
  else inTime.sort((a, b) => a.arrive - b.arrive);

  const seen = new Set();
  const unique = [];
  inTime.forEach((option) => {
    if (seen.has(option.sig)) return;
    seen.add(option.sig);
    unique.push(option);
  });

  // The same journey reached at two different transfer stops reads identically in
  // the list, so only the first of them is kept.
  const patternKey = (option) =>
    option.legs
      .filter((leg) => leg.kind === 'board')
      .map((leg) => leg.pattern)
      .join('>');
  const seenDisplay = new Set();
  const distinct = [];
  unique.forEach((option) => {
    const display = `${patternKey(option)}|${option.depart_at}|${option.arrive_at}`;
    if (seenDisplay.has(display)) return;
    seenDisplay.add(display);
    distinct.push(option);
  });

  // Six journeys at most, with no more than two of the same set of routes so a
  // frequent direct bus cannot crowd out the transfer alternatives.
  const picked = [];
  const perPattern = new Map();
  distinct.forEach((option) => {
    if (picked.length >= MAX_OPTIONS) return;
    const key = patternKey(option);
    const count = perPattern.get(key) || 0;
    if (count >= MAX_PER_PATTERN) return;
    perPattern.set(key, count + 1);
    picked.push(option);
  });
  if (picked.length < MAX_OPTIONS) {
    distinct.forEach((option) => {
      if (picked.length >= MAX_OPTIONS) return;
      if (!picked.includes(option)) picked.push(option);
    });
  }

  return { options: picked, now: clockLabel(now), mode };
}