import { Crosshair, Loader2, LocateFixed } from 'lucide-react';
import { cn } from '@/lib/utils';
import { formatAccuracy } from '@/lib/geo';

// Shows the address the GPS resolved, and asks the browser for location access.
export default function MyLocationCard({ address, postalCode, accuracy, locating, resolving, error, hasPosition, confirmed, onLocate }) {
  return (
    <section className="rounded-2xl border border-border/60 bg-card p-3">
      <div className="flex items-start gap-2">
        <span className="w-7 h-7 rounded-lg bg-primary/10 text-primary flex items-center justify-center flex-shrink-0">
          <LocateFixed className="w-3.5 h-3.5" />
        </span>
        <div className="flex-1 min-w-0">
          <p className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">My location</p>
          <p className="text-[13px] font-semibold text-foreground leading-snug break-words">
            {locating
              ? 'Asking your device for a GPS fix…'
              : resolving
                ? 'Finding your address…'
                : address || (hasPosition ? 'Location found' : 'Location off, allow access to start')}
          </p>
        </div>
        {hasPosition && (
          <button
            onClick={onLocate}
            disabled={locating}
            className="flex items-center gap-1 px-2 py-1.5 rounded-lg border border-border/60 text-[11px] font-semibold text-foreground hover:bg-muted transition-colors disabled:opacity-50 flex-shrink-0"
          >
            {locating ? <Loader2 className="w-3 h-3 animate-spin" /> : <Crosshair className="w-3 h-3 text-primary" />}
            Update
          </button>
        )}
      </div>

      {/* No fix yet: one clear button that triggers the browser's own permission prompt. */}
      {!hasPosition && (
        <>
          <button
            onClick={onLocate}
            disabled={locating}
            className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-[12px] font-semibold text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-70"
          >
            {locating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Crosshair className="w-3.5 h-3.5" />}
            {locating ? 'Waiting for permission…' : 'Allow location access'}
          </button>
          <p className="mt-1.5 text-[10px] leading-snug text-muted-foreground">
            Your browser will ask to share your location. Choose Allow so stops closest to you can be found.
          </p>
        </>
      )}

      <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
        <span
          className={cn(
            'inline-flex items-center gap-1',
            hasPosition && (confirmed ? 'text-green-600 font-semibold' : 'text-amber-600 font-semibold')
          )}
        >
          <span className={cn('w-1.5 h-1.5 rounded-full', hasPosition ? (confirmed ? 'bg-green-500 animate-pulse' : 'bg-amber-500') : 'bg-muted-foreground/40')} />
          {!hasPosition
            ? 'GPS off'
            : confirmed
              ? (accuracy ? `GPS confirmed · ±${formatAccuracy(accuracy)}` : 'GPS confirmed')
              : `Approximate · ±${formatAccuracy(accuracy)}, not confirmed`}
        </span>
        {hasPosition && postalCode && <span className="truncate font-semibold text-foreground">· {postalCode}</span>}
        {hasPosition && confirmed && <span className="truncate">· used as your starting point</span>}
      </div>
      {hasPosition && !confirmed && (
        <p className="mt-1.5 text-[10px] leading-snug text-amber-700">
          This fix is too rough to confirm. Type your address in Starting point for exact directions.
        </p>
      )}

      {error && <p className="mt-2 text-[11px] text-destructive leading-snug">{error}</p>}
    </section>
  );
}