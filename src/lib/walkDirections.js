// Short walking directions for a walk leg, built from what the schedule index
// actually holds: the stop names either side and the coordinates of each end.
// The street is the one named in the stop the walk ends at, and the direction is
// the bearing between the two points, so nothing is guessed.
import { bearingBetween } from '@/lib/geo';

const STREET = /(street|avenue|road|boulevard|drive|trail|lane|crescent|close|gate|place|square|way|row)\b/i;
const COMPASS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];

function streetFrom(name) {
  const first = String(name || '').split('&')[0].trim();
  return STREET.test(first) ? first : null;
}

function directionWord(from, to) {
  if (!from || !to) return null;
  const bearing = bearingBetween(from, to);
  if (!Number.isFinite(bearing)) return null;
  return COMPASS[Math.round((((bearing % 360) + 360) % 360) / 45) % 8];
}

// The steps of a walk: which way to set off, how far, and where it ends.
export function walkDirections(leg, fromPoint, toPoint, t) {
  if (!leg) return [];
  const steps = [];
  const target = leg.to_name || '';
  const street = streetFrom(target) || streetFrom(leg.from_name);
  const direction = directionWord(fromPoint, toPoint);

  if (street && direction) steps.push(t('journey.headDirection', { direction, street }));
  else if (street) steps.push(t('journey.headStreet', { street }));
  else if (target) steps.push(t('journey.headToward', { target }));

  if (Number(leg.metres) > 40) steps.push(t('journey.continueMetres', { m: Math.round(leg.metres) }));
  if (target) steps.push(t('journey.arriveAt', { target }));
  return steps;
}