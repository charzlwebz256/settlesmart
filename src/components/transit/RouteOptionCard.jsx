import { ChevronRight, Footprints } from 'lucide-react';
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

// One journey in the list: the duration, the time range, the buses in order, and
// the stop the rider walks to first.
export default function RouteOptionCard({ option, selected, onSelect }) {
  const legs = Array.isArray(option?.legs) ? option.legs : [];
  const board = legs.find((leg) => leg.kind === 'board') || null;
  const firstWalk = legs[0]?.kind === 'walk' ? legs[0] : null;
  const chips = legs.filter((leg) => leg.kind === 'walk' || leg.kind === 'board');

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
      <div className="flex items-start gap-3">
        <div className="w-14 flex-shrink-0">
          <p className="font-heading text-lg font-bold leading-tight text-foreground">
            {option.total_minutes}
            <span className="ml-0.5 text-[11px] font-semibold text-muted-foreground">min</span>
          </p>
          <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
            {transferLabel(option)}
          </p>
        </div>

        <div className="min-w-0 flex-1">
          <p className="text-[12px] font-semibold text-foreground">
            {option.depart_at} - {option.arrive_at}
          </p>

          <div className="mt-1.5 flex flex-wrap items-center gap-1">
            {chips.map((leg, index) =>
              leg.kind === 'walk' ? (
                <span
                  key={`w-${index}`}
                  className="flex items-center gap-1 rounded-md bg-muted px-1.5 py-1 text-[10px] font-semibold text-muted-foreground"
                >
                  <Footprints className="h-3 w-3" />
                  {leg.minutes} min
                </span>
              ) : (
                <span
                  key={`b-${index}`}
                  className="rounded-md px-2 py-1 text-[11px] font-bold"
                  style={{
                    backgroundColor: leg.route_color || '#0f766e',
                    color: readableText(leg.route_color),
                  }}
                >
                  {leg.route_short}
                </span>
              )
            )}
          </div>

          <p className="mt-1.5 truncate text-[11px] text-muted-foreground">
            {board && firstWalk
              ? `${firstWalk.minutes} min walk from ${board.stop?.name || 'the stop'}`
              : 'Walk the whole way'}
          </p>
        </div>

        <ChevronRight className="mt-1 h-4 w-4 flex-shrink-0 text-muted-foreground" aria-hidden="true" />
      </div>
    </button>
  );
}