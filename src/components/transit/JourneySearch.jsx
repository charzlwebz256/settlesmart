import { ChevronDown, Clock, Loader2, LocateFixed, MapPin, Search, X } from 'lucide-react';
import { cn } from '@/lib/utils';

const inputClass =
  'w-full rounded-lg border border-border/60 bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20';

// The two rows that start a journey: a start point that only changes when the
// person changes it, and a destination searched against the schedule itself.
export default function JourneySearch({
  start,
  onChangeStart,
  value,
  onChange,
  suggestions,
  fallbackNote,
  searching,
  onPick,
  onSubmit,
  loading,
  disabled,
  note,
  startNote,
  onUseLocation,
  locatingStart,
  locateLabel,
  timeLabel,
  timeAria,
  onOpenTime,
}) {
  const showSuggestions = suggestions.length > 0;

  return (
    <section className="rounded-2xl border border-border/60 bg-card p-3">
      <div className="space-y-2">
        <div className="flex items-start gap-2">
          <span className="mt-1 flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-full bg-primary/10">
            <MapPin className="h-3 w-3 text-primary" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">From</p>
            <p className="truncate text-[13px] font-semibold text-foreground">
              {start?.name || start?.address || 'No start point saved yet'}
            </p>
            {start?.address && start.address !== start.name && (
              <p className="truncate text-[11px] text-muted-foreground">{start.address}</p>
            )}
          </div>
          <div className="flex flex-shrink-0 items-center gap-1">
            {onUseLocation && (
              <button
                type="button"
                onClick={onUseLocation}
                aria-label={locateLabel || 'Use my location as the start point'}
                title={locateLabel || 'Use my location as the start point'}
                className="flex h-7 w-7 items-center justify-center rounded-lg border border-border/60 text-primary transition-colors hover:bg-muted"
              >
                {locatingStart ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <LocateFixed className="h-3.5 w-3.5" />
                )}
              </button>
            )}
            <button
              type="button"
              onClick={onChangeStart}
              className="rounded-lg border border-border/60 px-2 py-1 text-[11px] font-semibold text-primary transition-colors hover:bg-muted"
            >
              Change start
            </button>
          </div>
        </div>

        {startNote && <p className="pl-7 text-[11px] leading-snug text-muted-foreground">{startNote}</p>}

        <div className="flex items-start gap-2">
          <span className="mt-6 flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-full bg-accent/15">
            <Search className="h-3 w-3 text-accent" />
          </span>
          <div className="relative min-w-0 flex-1">
            <label htmlFor="journey-to" className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
              To
            </label>
            <div className="relative mt-0.5">
              <input
                id="journey-to"
                value={value}
                onChange={(event) => onChange(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    event.preventDefault();
                    onSubmit();
                  }
                }}
                disabled={disabled}
                placeholder="Search a stop or an address"
                autoComplete="off"
                className={cn(inputClass, 'pr-8')}
              />
              {searching && (
                <Loader2 className="absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 animate-spin text-muted-foreground" />
              )}
              {!searching && value && (
                <button
                  type="button"
                  onClick={() => onChange('')}
                  aria-label="Clear destination"
                  className="absolute right-2 top-1/2 flex h-5 w-5 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground hover:bg-muted"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>
            {(showSuggestions || fallbackNote) && (
              <ul className="absolute inset-x-0 top-full z-[1100] mt-1 max-h-64 overflow-y-auto rounded-lg border border-border/50 bg-card shadow-lg">
                {fallbackNote && (
                  <li className="border-b border-border/30 px-3 py-2 text-[11px] leading-snug text-muted-foreground">
                    {fallbackNote}
                  </li>
                )}
                {suggestions.map((place, index) => (
                  <li key={`${place.kind}-${place.id || place.lat}-${index}`}>
                    {place.group && place.group !== suggestions[index - 1]?.group && (
                      <p className="px-3 pb-0.5 pt-2 text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
                        {place.group}
                      </p>
                    )}
                    <button
                      type="button"
                      onClick={() => onPick(place)}
                      className="flex w-full items-start gap-2 border-b border-border/30 px-3 py-2 text-left last:border-0 hover:bg-muted"
                    >
                      {place.kind === 'stop' ? (
                        <span className="mt-1 h-1.5 w-1.5 flex-shrink-0 rounded-full bg-primary" />
                      ) : (
                        <MapPin className="mt-0.5 h-3 w-3 flex-shrink-0 text-accent" />
                      )}
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13px] font-semibold text-foreground">{place.name}</span>
                        <span className="block truncate text-[11px] text-muted-foreground">{place.address}</span>
                      </span>
                      {place.chip && (
                        <span className="mt-0.5 flex-shrink-0 rounded-full bg-muted px-1.5 py-0.5 text-[9px] font-bold text-muted-foreground">
                          {place.chip}
                        </span>
                      )}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {onOpenTime && (
          <button
            type="button"
            onClick={onOpenTime}
            aria-haspopup="dialog"
            aria-label={timeAria || timeLabel}
            className="flex min-h-[44px] w-full items-center gap-2 rounded-xl border border-border/60 bg-background px-3 py-2 text-left transition-colors hover:bg-muted"
          >
            <Clock className="h-4 w-4 flex-shrink-0 text-primary" />
            <span className="min-w-0 flex-1 truncate text-[13px] font-semibold text-foreground">{timeLabel}</span>
            <ChevronDown className="h-4 w-4 flex-shrink-0 text-muted-foreground" />
          </button>
        )}

        <button
          type="button"
          onClick={onSubmit}
          disabled={disabled || loading || !value.trim()}
          className="flex w-full items-center justify-center gap-2 rounded-lg bg-primary py-2 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-50"
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          {loading ? 'Planning your journey…' : 'Find journey'}
        </button>

        {note && <p className="text-[11px] leading-snug text-muted-foreground">{note}</p>}
      </div>
    </section>
  );
}