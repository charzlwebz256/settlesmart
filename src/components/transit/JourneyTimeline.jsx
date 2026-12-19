import { Bus, Footprints, Radio } from 'lucide-react';
import { cn } from '@/lib/utils';
import { reportedAgo } from '@/lib/etsLive';
import { liveForLeg, rideState } from '@/lib/journeyLive';
import { useLanguage } from '@/lib/i18n/LanguageProvider';
import JourneyStopTimeline from '@/components/transit/JourneyStopTimeline';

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
  const live = liveForLeg(leg, vehicles, feedAt);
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

function RideLeg({ leg, vehicles, feedAt, onSelectStop }) {
  const { t } = useLanguage();
  const vehicle = liveForLeg(leg, vehicles, feedAt);
  const state = rideState(leg, vehicle);
  const ago = vehicle ? agoLabel(t, vehicle) : null;

  return (
    <li className="relative pl-9">
      <span className="absolute left-[9px] top-1 h-full w-0.5 bg-border" aria-hidden="true" />
      <span className="absolute left-0 top-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-primary/10 text-primary">
        <Bus className="h-3 w-3" />
      </span>
      <p className="text-[13px] font-semibold text-foreground">
        Ride {leg.stop_count} stops ({leg.minutes} min)
      </p>
      <p className="mt-0.5 flex flex-wrap items-center gap-1 text-[10px] font-semibold text-muted-foreground">
        {vehicle ? (
          <>
            <Radio className="h-2.5 w-2.5 text-primary" />
            <span className="text-primary">Live</span>
            {state.atName && <span>· at {state.atName}</span>}
            {ago && <span>· {ago}</span>}
          </>
        ) : (
          <span>Scheduled</span>
        )}
      </p>
      <div className="mt-1.5">
        <JourneyStopTimeline leg={leg} vehicle={vehicle} onSelectStop={onSelectStop} />
      </div>
    </li>
  );
}

// The itinerary, top to bottom: walk, board, the ride stop by stop with the live
// bus on the line, and any final walk.
export default function JourneyTimeline({ option, vehicles, feedAt, onSelectStop }) {
  if (!option) return null;
  return (
    <ol className="space-y-2.5">
      {option.legs.map((leg, index) => {
        if (leg.kind === 'walk') return <WalkLeg key={`w-${index}`} leg={leg} />;
        if (leg.kind === 'board') {
          return <BoardLeg key={`b-${index}`} leg={leg} vehicles={vehicles} feedAt={feedAt} />;
        }
        return (
          <RideLeg
            key={`r-${index}`}
            leg={leg}
            vehicles={vehicles}
            feedAt={feedAt}
            onSelectStop={onSelectStop}
          />
        );
      })}
    </ol>
  );
}