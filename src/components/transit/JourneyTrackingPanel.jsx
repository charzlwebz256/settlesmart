import { Bus, Flag, MapPin, Navigation } from 'lucide-react';
import { cn } from '@/lib/utils';

const PHASES = {
  'to-stop': { icon: Navigation, accent: 'text-foreground' },
  'at-stop': { icon: MapPin, accent: 'text-foreground' },
  riding: { icon: Bus, accent: 'text-primary' },
  'get-off': { icon: Flag, accent: 'text-destructive' },
  'get-off-now': { icon: Flag, accent: 'text-destructive' },
};

function metresAway(metres) {
  if (!Number.isFinite(metres)) return null;
  return metres < 1000 ? `${Math.round(metres)} m` : `${(metres / 1000).toFixed(1)} km`;
}

// Where the rider is in their journey, updated as they and their bus move.
export default function JourneyTrackingPanel({ tracking, address, accuracy, feedUnavailable, onStop }) {
  if (!tracking) return null;
  const { phase, board, ride, state, alight, toBoard, busToBoard } = tracking;
  const { icon: Icon, accent } = PHASES[phase] || PHASES['to-stop'];

  const stopName = board?.stop?.name || 'your stop';
  const alightName = alight?.name || 'your stop';

  let label = `Head to ${stopName}`;
  let detail = toBoard !== null ? `${metresAway(toBoard)} away` : 'Finding your way to the stop';
  if (phase === 'at-stop') {
    label = `Waiting at ${stopName}`;
    detail = state.live
      ? `Bus ${board.route_short} is ${metresAway(busToBoard) || 'nearby'} away`
      : 'Bus has not reported yet';
  }
  if (phase === 'riding') {
    label = `On bus ${board.route_short} to ${alightName}`;
    detail = `${state.remainingStops} stop${state.remainingStops === 1 ? '' : 's'} left${state.etaLabel ? ` · arrive ${state.etaLabel}` : ''}`;
  }
  if (phase === 'get-off' || phase === 'get-off-now') {
    label = phase === 'get-off-now' ? 'Get off now' : 'Get off at the next stop';
    detail = alightName;
  }

  return (
    <section className="rounded-2xl border border-primary/30 bg-card p-3">
      <div className="flex items-center justify-between gap-2">
        <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wide text-primary">
          <span className="relative flex h-1.5 w-1.5" aria-hidden="true">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary opacity-75" />
            <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-primary" />
          </span>
          Tracking journey
        </p>
        <button
          type="button"
          onClick={onStop}
          className="rounded-lg border border-border/60 px-2 py-1 text-[10px] font-semibold text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          Stop
        </button>
      </div>

      <div className="mt-2 flex items-start gap-2">
        <span className="mt-0.5 flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full bg-primary/10">
          <Icon className={cn('h-3.5 w-3.5', accent)} />
        </span>
        <div className="min-w-0 flex-1">
          <p className={cn('text-[13px] font-bold leading-tight', accent)}>{label}</p>
          <p className="truncate text-[11px] text-muted-foreground">{detail}</p>
        </div>
      </div>

      {(phase === 'riding' || phase === 'get-off' || phase === 'get-off-now') && (
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full bg-primary transition-[width] duration-700 ease-out"
            style={{ width: `${tracking.progress}%` }}
          />
        </div>
      )}

      <p className="mt-2 flex items-center gap-1 text-[10px] text-muted-foreground">
        <MapPin className="h-2.5 w-2.5 flex-shrink-0" />
        <span className="truncate">
          {tracking.gpsStale
            ? 'Waiting for your GPS signal…'
            : address || 'Finding your location…'}
          {!tracking.gpsStale && Number.isFinite(accuracy) ? ` · ±${Math.round(accuracy)} m` : ''}
        </span>
      </p>

      {!state.live && feedUnavailable && (
        <p className="mt-1 text-[10px] text-muted-foreground">
          Live bus positions are offline right now. Times below are the timetable.
        </p>
      )}
    </section>
  );
}