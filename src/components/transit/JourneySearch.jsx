import { useState } from 'react';
import { ChevronDown, Clock, Loader2, LocateFixed, MapPin, Search, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import SuggestionList from '@/components/transit/SuggestionList';
import { suggestionKeyDown } from '@/lib/suggestionKeys';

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
  // Escape closes the matches, and typing opens them again.
  const [activeIndex, setActiveIndex] = useState(-1);
  const [closed, setClosed] = useState(false);
  const items = closed ? [] : suggestions;

  const pick = (place) => {
    setClosed(true);
    setActiveIndex(-1);
    onPick(place);
  };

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
                onChange={(event) => {
                  setClosed(false);
                  setActiveIndex(-1);
                  onChange(event.target.value);
                }}
                onKeyDown={(event) =>
                  suggestionKeyDown(event, {
                    items,
                    activeIndex,
                    onActive: setActiveIndex,
                    onPick: pick,
                    onClose: () => setClosed(true),
                    onEnter: onSubmit,
                  })
                }
                onBlur={() => setClosed(true)}
                aria-autocomplete="list"
                aria-expanded={items.length > 0}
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
            <SuggestionList
              items={items}
              activeIndex={activeIndex}
              onPick={pick}
              onHover={setActiveIndex}
            />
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