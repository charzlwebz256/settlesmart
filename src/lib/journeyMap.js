// The geometry of a planned journey, taken only from the schedule index: a
// dashed walk to the stop, the bus along the stops it calls at, and the last walk.
// No road is drawn that the schedule does not itself describe.

function point(value) {
  if (!value) return null;
  if (Array.isArray(value)) {
    return Number.isFinite(value[0]) && Number.isFinite(value[1]) ? { lat: value[0], lng: value[1] } : null;
  }
  return Number.isFinite(value.lat) && Number.isFinite(value.lng) ? { lat: value.lat, lng: value.lng } : null;
}

const pair = (value) => [value.lat, value.lng];

// Where each leg starts and ends, so a walk can say which way it sets off and
// the map knows the two ends of every piece of the journey.
export function journeyLegPoints(option, startValue, endValue) {
  const legs = option?.legs || [];
  const points = [];
  let cursor = point(startValue);

  legs.forEach((leg, index) => {
    if (leg.kind === 'board') {
      const stop = point(leg.stop);
      if (stop) cursor = stop;
      points[index] = { from: cursor, to: cursor };
      return;
    }
    if (leg.kind === 'ride') {
      const first = point(leg.stops?.[0]);
      const last = point(leg.stops?.[leg.stops.length - 1]);
      points[index] = { from: first || cursor, to: last || cursor };
      cursor = last || cursor;
      return;
    }
    const next = legs[index + 1];
    const to =
      next?.kind === 'board'
        ? point(next.stop)
        : next?.kind === 'ride'
          ? point(next.stops?.[0])
          : point(endValue);
    points[index] = { from: cursor, to };
    if (to) cursor = to;
  });

  return points;
}

export function buildJourneyMapLegs(option, startValue, endValue) {
  if (!option) return [];
  const legs = option.legs || [];
  const out = [];
  let cursor = point(startValue);
  let color = null;

  legs.forEach((leg, index) => {
    if (leg.kind === 'board') {
      const stop = point(leg.stop);
      if (stop) cursor = stop;
      color = leg.route_color || '#1a73e8';
      return;
    }

    if (leg.kind === 'ride') {
      const stops = (leg.stops || []).filter((stop) => point(stop));
      if (stops.length > 1) {
        out.push({
          kind: 'bus',
          path: stops.map((stop) => pair(point(stop))),
          color: color || '#1a73e8',
          intermediate_stops: stops,
        });
        cursor = point(stops[stops.length - 1]);
      }
      return;
    }

    if (leg.kind === 'walk') {
      const next = legs[index + 1];
      const to =
        next?.kind === 'board'
          ? point(next.stop)
          : next?.kind === 'ride'
            ? point(next.stops?.[0])
            : point(endValue);
      if (cursor && to) out.push({ kind: 'walk', path: [pair(cursor), pair(to)] });
      if (to) cursor = to;
    }
  });

  return out;
}