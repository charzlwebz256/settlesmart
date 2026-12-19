import { useEffect, useState } from 'react';
import { Bus, ChevronDown, Radio } from 'lucide-react';
import { cn } from '@/lib/utils';
import { agoText, findLiveVehicle, nearestStopIndex } from '@/lib/journeyLive';
import JourneyStopList from './JourneyStopList';
import JourneyOnboardInfo from './JourneyOnboardInfo';
import { useLanguage } from '@/lib/i18n/LanguageProvider';

// The ride itself: how many stops and how long, opened into the full stop list
// with the bus advancing down it as the feed reports.
export default function JourneyRideRow({ leg, vehicles, feedAt, following, rowRef }) {
  const { t } = useLanguage();
  // The ride opens on its stop list, in the order the bus calls at them.
  const [open, setOpen] = useState(true);
  const [reached, setReached] = useState(-1);
  const vehicle = findLiveVehicle(leg, vehicles, feedAt);
  const nearest = vehicle ? nearestStopIndex(leg.stops, vehicle) : -1;

  // The marker only ever moves forward along the ride, and only when a live
  // position says so: without one it stays where it last was.
  useEffect(() => {
    setReached((current) => {
      if (nearest < 0) return current;
      return current < 0 ? nearest : Math.max(current, nearest);
    });
  }, [nearest]);

  const live = Boolean(vehicle);
  const ago = vehicle ? agoText(t, vehicle) : null;

  return (
    <div ref={rowRef} className="rounded-xl border border-border/50 bg-background/60">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        className="flex w-full items-start gap-2 p-2.5 text-left"
      >
        <span className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
          <Bus className="h-3.5 w-3.5" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[13px] font-semibold text-foreground">
            {t('journey.rideRow', { stops: leg.stop_count, min: leg.minutes })}
          </span>
          <span className="mt-0.5 flex flex-wrap items-center gap-1 text-[10px] font-semibold">
            {live ? (
              <>
                <Radio className="h-2.5 w-2.5 text-primary" />
                <span className="text-primary">{t('journey.liveUpdated', { ago: ago || '' })}</span>
              </>
            ) : (
              <span className="text-muted-foreground">{t('journey.scheduledPosition')}</span>
            )}
          </span>
        </span>
        <ChevronDown
          className={cn('mt-1 h-3.5 w-3.5 flex-shrink-0 text-muted-foreground transition-transform', open && 'rotate-180')}
        />
      </button>

      {open && (
        <div className="border-t border-border/50 px-2.5 py-2">
          <JourneyStopList stops={leg.stops} activeIndex={reached} live={live} following={following} />
        </div>
      )}

      <JourneyOnboardInfo leg={leg} vehicle={vehicle} />
    </div>
  );
}