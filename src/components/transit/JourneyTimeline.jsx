import { useEffect, useState } from 'react';
import { Bus, ChevronDown, Footprints, Radio } from 'lucide-react';
import { cn } from '@/lib/utils';
import { distanceMeters } from '@/lib/geo';
import { reportedAgo } from '@/lib/etsLive';
import { useLanguage } from '@/lib/i18n/LanguageProvider';

// A position older than this is not where the bus is any more.
const STALE_S = 90;

// The live vehicle running this leg, if the feed still has it: the exact trip
// when it is reporting, otherwise the one bus on the same route and direction.
function findLive(leg, vehicles, feedAt) {
  if (feedAt) {
    const age = (Date.now() - new Date(feedAt).getTime()) / 1000;
    if (Number.isFinite(age) && age > STALE_S) return null;
  }
  const fresh = (vehicle) => !Number.isFinite(vehicle.age_seconds) || vehicle.age_seconds <= STALE_S;
  const list = (vehicles || []).filter(fresh);
  const exact = leg.trip_id ? list.find((vehicle) => vehicle.trip_id === leg.trip_id) : null;
  if (exact) return exact;
  if (!leg.pattern) return null;
  const sameRoute = list.filter((vehicle) => `${vehicle.route_id}|${vehicle.direction}` === leg.pattern);
  return sameRoute.length === 1 ? sameRoute[0] : null;
}

// Which stop of the ride the bus has just passed.
function nearestStop(stops, vehicle) {
  let index = -1;
  let best = Infinity;
  (stops || []).forEach((stop, position) => {
    if (!Number.isFinite(stop.lat) || !Number.isFinite(stop.lng)) return;
    const metres = distanceMeters(
      { lat: stop.lat, lng: stop.lng },
      { lat: vehicle.latitude, lng: vehicle.longitude }
    );
    if (metres < best) {
      best = metres;
      index = position;
    }
  });
  return index;
}

function agoLabel(t, vehicle) {
  const ago = reportedAgo(vehicle.timestamp);
  if (!ago) return null;
  if (ago.unit === 'now') return t('transitLive.reportedNow');
  if (ago.unit === 'seconds') return t('transitLive.reportedSeconds', { n: ago.value });
  return t('transitLive.reportedMinutes', { n: ago.value });
}

function WalkLeg({ leg }) {
  return (
    <li className="relative pl-9">
      <span className="absolute left-[9px] top-1 h-full w-0.5 bg-border" aria-hidden="true" />
      <span className="absolute left-0 top-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-muted text-muted-foreground">
        <Footprints className="h-3 w-3" />
      </span>
      <p className="text-[13px] font-semibold text-foreground">Walk {leg.minutes} min</p>
      <p className="text-[11px] text-muted-foreground">
        {leg.metres} m{leg.to_name ? ` to ${leg.to_name}` : ''}
      </p>
    </li>
  );
}

function BoardLeg({ leg, vehicles, feedAt }) {
  const live = findLive(leg, vehicles, feedAt);
  return (
    <li className="relative pl-9">
      <span className="absolute left-[9px] top-1 h-full w-0.5 bg-border" aria-hidden="true" />
      <span className="absolute left-0 top-0.5 h-5 w-5 rounded-full border-2 border-primary bg-card" aria-hidden="true" />
      {leg.transfer_from && (
        <p className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
          Transfer at {leg.transfer_from}
        </p>
      )}
      <p className="truncate text-[13px] font-semibold text-foreground">{leg.stop?.name}</p>
      <p className="flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
        <span
          className="rounded px-1.5 py-0.5 text-[10px] font-bold text-white"
          style={{ backgroundColor: leg.route_color || '#0f766e' }}
        >
          {leg.route_short}
        </span>
        <span className="truncate">
          {leg.headsign ? `to ${leg.headsign}` : leg.route_long || ''}
        </span>
      </p>
      <p className="mt-0.5 text-[11px] font-semibold">
        <span className="text-foreground">{leg.depart_at}</span>
        <span className={cn('ml-1.5 rounded px-1.5 py-0.5 text-[10px] font-bold', live ? 'bg-primary/15 text-primary' : 'bg-muted text-muted-foreground')}>
          {live ? 'Live' : 'Scheduled'}
        </span>
      </p>
    </li>
  );
}

function RideLeg({ leg, vehicles, feedAt }) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const [reached, setReached] = useState(-1);
  const vehicle = findLive(leg, vehicles, feedAt);
  const nearest = vehicle ? nearestStop(leg.stops, vehicle) : -1;

  // The marker only ever moves forward along the ride, and only when a live
  // position says so: without one it stays on the scheduled stop.
  useEffect(() => {
    setReached((current) => {
      if (nearest < 0) return -1;
      return current < 0 ? nearest : Math.max(current, nearest);
    });
  }, [nearest]);

  const at = reached >= 0 ? leg.stops?.[reached]?.name : null;
  const ago = vehicle ? agoLabel(t, vehicle) : null;

  return (
    <li className="relative pl-9">
      <span className="absolute left-[9px] top-1 h-full w-0.5 bg-border" aria-hidden="true" />
      <span className="absolute left-0 top-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-primary/10 text-primary">
        <Bus className="h-3 w-3" />
      </span>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-2 text-left"
      >
        <span className="text-[13px] font-semibold text-foreground">
          Ride {leg.stop_count} stops ({leg.minutes} min)
        </span>
        <ChevronDown className={cn('h-3.5 w-3.5 flex-shrink-0 text-muted-foreground transition-transform', open && 'rotate-180')} />
      </button>
      <p className="mt-0.5 flex flex-wrap items-center gap-1 text-[10px] font-semibold text-muted-foreground">
        {vehicle ? (
          <>
            <Radio className="h-2.5 w-2.5 text-primary" />
            <span className="text-primary">Live</span>
            {at && <span>· at {at}</span>}
            {ago && <span>· {ago}</span>}
          </>
        ) : (
          <span>Scheduled</span>
        )}
      </p>
      {open && (
        <ol className="mt-1 space-y-0.5 border-l border-border/60 pl-2">
          {(leg.stops || []).map((stop, index) => (
            <li key={`${stop.id}-${index}`} className="flex items-center gap-1.5 py-0.5 text-[11px]">
              {vehicle && index === reached ? (
                <Bus className="h-3 w-3 flex-shrink-0 text-primary" />
              ) : !vehicle && index === 0 ? (
                <Bus className="h-3 w-3 flex-shrink-0 text-muted-foreground" />
              ) : (
                <span
                  className={cn(
                    'h-1 w-1 flex-shrink-0 rounded-full',
                    vehicle && index <= reached ? 'bg-primary' : 'bg-muted-foreground/40'
                  )}
                />
              )}
              <span className={cn('truncate', vehicle && index <= reached ? 'text-muted-foreground' : 'text-foreground')}>
                {stop.name}
              </span>
            </li>
          ))}
        </ol>
      )}
    </li>
  );
}

// The itinerary, top to bottom: walk, board, ride, and any final walk, with the
// live bus sitting on the stop it has just passed.
export default function JourneyTimeline({ option, vehicles, feedAt }) {
  if (!option) return null;
  return (
    <ol className="space-y-2.5">
      {option.legs.map((leg, index) => {
        if (leg.kind === 'walk') return <WalkLeg key={`w-${index}`} leg={leg} />;
        if (leg.kind === 'board') {
          return <BoardLeg key={`b-${index}`} leg={leg} vehicles={vehicles} feedAt={feedAt} />;
        }
        return <RideLeg key={`r-${index}`} leg={leg} vehicles={vehicles} feedAt={feedAt} />;
      })}
    </ol>
  );
}