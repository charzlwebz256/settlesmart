import { Footprints, Route, X } from 'lucide-react';
import { Button } from '@/components/ui/button';

const LABELS = {
  city: 'City centre',
  stop: 'Transit stop',
  station: 'Bus station',
  start: 'Starting point',
  destination: 'Destination',
};

// What a tapped map pin shows: where it is, how far, and the two things worth
// doing with it. Kept out of the map file so the Google Maps code stays readable.
export default function MapPinCard({ pin, distanceLabel, onClose, onDirections, onWalk }) {
  return (
    <div className="absolute left-3 top-3 z-20 w-[min(17rem,calc(100%-1.5rem))] rounded-xl border border-border/60 bg-card/95 p-3 shadow-xl backdrop-blur">
      <div className="flex items-start justify-between gap-2">
        <p className="text-[10px] font-bold uppercase tracking-wide text-primary">{LABELS[pin.type] || 'Place'}</p>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close pin details"
          className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <p className="mt-0.5 font-heading text-sm font-bold leading-tight">{pin.name}</p>
      {pin.address && pin.address !== pin.name && (
        <p className="mt-0.5 text-[11px] leading-snug text-muted-foreground">{pin.address}</p>
      )}
      {distanceLabel && (
        <p className="mt-1 text-[10px] font-semibold text-muted-foreground">{distanceLabel}</p>
      )}

      <div className="mt-2 flex gap-1.5">
        <Button
          size="sm"
          onClick={onDirections}
          className="h-8 flex-1 rounded-lg gap-1 text-[11px] font-semibold"
        >
          <Route className="h-3.5 w-3.5" /> Directions
        </Button>
        {onWalk && (
          <Button
            size="sm"
            variant="outline"
            onClick={onWalk}
            className="h-8 rounded-lg gap-1 text-[11px] font-semibold"
          >
            <Footprints className="h-3.5 w-3.5" /> Walk
          </Button>
        )}
      </div>
    </div>
  );
}