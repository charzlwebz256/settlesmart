import { Footprints } from 'lucide-react';
import { cn } from '@/lib/utils';

// Route colours come from the schedule and some are pale: the label on them stays
// readable instead of white on yellow.
function readableText(hex) {
  const clean = String(hex || '').replace('#', '');
  if (clean.length !== 6) return '#ffffff';
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return 0.299 * r + 0.587 * g + 0.114 * b > 165 ? '#131720' : '#ffffff';
}

// How many buses the journey uses, in the words the list shows.
export function transferLabel(option) {
  if (option?.kind === 'walk') return 'Walk only';
  const rides = (option?.legs || []).filter((leg) => leg.kind === 'board').length;
  if (rides <= 1) return 'Direct';
  return rides - 1 === 1 ? '1 transfer' : `${rides - 1} transfers`;
}

// One journey in the list, read the way the journey itself reads: how long it
// takes, when it lands, and the buses in order with the walks between them.
export default function RouteOptionCard({ option, selected, onSelect }) {
  const legs = Array.isArray(option?.legs) ? option.legs : [];
  const rides = legs.filter((leg) => leg.kind === 'board').length;
  const transfers = Math.max(0, rides - 1);
  const steps = legs.filter((leg) => leg.kind === 'walk' || leg.kind === 'board');

  return (
    <button
      type="button"
      onClick={() => onSelect?.(option)}
      aria-pressed={selected}
      className={cn(
        'w-full rounded-2xl border bg-card p-3 text-left transition-colors',
        selected
          ? 'border-primary ring-2 ring-primary/20'
          : 'border-border/60 hover:bg-muted/40'
      )}
    >
      <div className="flex items-baseline gap-2">
        <p className="text-[16px] font-bold leading-snug text-foreground">
          {option.total_minutes} min
        </p>
        <p className="text-[14px] leading-snug text-muted-foreground">arrive {option.arrive_at}</p>
        {transfers > 0 && (
          <p className="ml-auto flex-shrink-0 text-[14px] leading-snug text-muted-foreground">
            {transferLabel(option)}
          </p>
        )}
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1">
        {steps.map((leg, index) =>
          leg.kind === 'walk' ? (
            <span
              key={`w-${index}`}
              className="flex items-center gap-1 text-[14px] leading-snug text-muted-foreground"
            >
              <Footprints className="h-3.5 w-3.5" aria-hidden="true" />
              {leg.minutes} min
            </span>
          ) : (
            <span
              key={`b-${index}`}
              className="rounded px-1.5 py-0.5 text-[12px] font-bold"
              style={{
                backgroundColor: leg.route_color || '#0f766e',
                color: readableText(leg.route_color),
              }}
            >
              {leg.route_short}
            </span>
          )
        )}
        {steps.length === 0 && (
          <span className="text-[14px] leading-snug text-muted-foreground">Walk the whole way</span>
        )}
      </div>
    </button>
  );
}