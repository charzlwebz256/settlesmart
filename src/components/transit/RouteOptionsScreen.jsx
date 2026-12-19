import { useEffect, useMemo, useState } from 'react';
import { Bus, ChevronDown, Clock, Footprints, Loader2 } from 'lucide-react';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import RouteOptionCard from '@/components/transit/RouteOptionCard';

const SORTS = [
  { id: 'arrival', label: 'Earliest arrival' },
  { id: 'transfers', label: 'Fewest transfers' },
  { id: 'walking', label: 'Least walking' },
];

const TRANSFERS = [
  { id: 'any', label: 'Any' },
  { id: '1', label: '1 transfer' },
  { id: '2', label: '2 transfers' },
];

const selectClass =
  'w-full rounded-lg border border-border/60 bg-background px-2 py-2 text-[11px] font-semibold text-foreground focus:outline-none focus:ring-2 focus:ring-primary/20';

function transfersOf(option) {
  return Number.isFinite(option?.transfers)
    ? option.transfers
    : Math.max(0, (option?.legs || []).filter((leg) => leg.kind === 'board').length - 1);
}

// The list of journeys for the destination, in the shape of a transit app's
// public transport screen: every option, the way to sort them, and how many
// changes are allowed.
export default function RouteOptionsScreen({
  open,
  onClose,
  options = [],
  selectedSig,
  onSelect,
  timeLabel,
  onOpenTime,
  loading,
}) {
  const [mode, setMode] = useState('transit');
  const [sort, setSort] = useState('arrival');
  const [transfers, setTransfers] = useState('any');

  // A new plan starts from the top: transit, earliest arrival, any changes.
  useEffect(() => {
    if (!open) return;
    setMode('transit');
    setSort('arrival');
    setTransfers('any');
  }, [open]);

  const bestTransit = useMemo(
    () => options.filter((option) => option.kind !== 'walk')[0] || null,
    [options]
  );
  const walkOption = useMemo(
    () => options.find((option) => option.kind === 'walk') || null,
    [options]
  );

  const list = useMemo(() => {
    const base =
      mode === 'walk'
        ? walkOption
          ? [walkOption]
          : []
        : options.filter((option) => option.kind !== 'walk');

    const filtered =
      mode === 'walk' || transfers === 'any'
        ? base
        : base.filter((option) =>
            transfers === '1' ? transfersOf(option) === 1 : transfersOf(option) >= 2
          );

    const sorted = [...filtered];
    if (sort === 'transfers') {
      sorted.sort((a, b) => transfersOf(a) - transfersOf(b) || a.arrive - b.arrive);
    } else if (sort === 'walking') {
      sorted.sort((a, b) => (a.walk_minutes || 0) - (b.walk_minutes || 0) || a.arrive - b.arrive);
    } else {
      sorted.sort((a, b) => a.arrive - b.arrive);
    }
    return sorted;
  }, [mode, sort, transfers, options, walkOption]);

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose?.()}>
      <DialogContent className="flex h-[92dvh] w-[calc(100%-1rem)] max-w-lg flex-col gap-0 overflow-hidden p-0 sm:h-auto sm:max-h-[85dvh] sm:rounded-2xl">
        <div className="flex-shrink-0 space-y-2 border-b border-border/60 p-3 pr-12">
          <DialogTitle className="font-heading text-base font-bold text-foreground">
            Public transport
          </DialogTitle>

          <div className="grid grid-cols-2 gap-1 rounded-xl bg-muted p-1">
            <button
              type="button"
              onClick={() => setMode('transit')}
              aria-pressed={mode === 'transit'}
              className={cn(
                'flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg px-2 text-[12px] font-bold transition-colors',
                mode === 'transit'
                  ? 'bg-card text-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              <Bus className="h-3.5 w-3.5" aria-hidden="true" />
              Transit
              <span className="text-[11px] font-semibold text-muted-foreground">
                {bestTransit ? `${bestTransit.total_minutes} min` : '—'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setMode('walk')}
              disabled={!walkOption}
              aria-pressed={mode === 'walk'}
              className={cn(
                'flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg px-2 text-[12px] font-bold transition-colors disabled:opacity-40',
                mode === 'walk'
                  ? 'bg-card text-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              <Footprints className="h-3.5 w-3.5" aria-hidden="true" />
              Walk
              <span className="text-[11px] font-semibold text-muted-foreground">
                {walkOption ? `${walkOption.total_minutes} min` : '—'}
              </span>
            </button>
          </div>

          <button
            type="button"
            onClick={onOpenTime}
            aria-haspopup="dialog"
            aria-label="Change the leave time"
            className="flex min-h-[40px] w-full items-center gap-2 rounded-lg border border-border/60 bg-background px-2.5 py-2 text-left transition-colors hover:bg-muted"
          >
            <Clock className="h-3.5 w-3.5 flex-shrink-0 text-primary" aria-hidden="true" />
            <span className="min-w-0 flex-1 truncate text-[12px] font-semibold text-foreground">
              {timeLabel}
            </span>
            <ChevronDown className="h-3.5 w-3.5 flex-shrink-0 text-muted-foreground" aria-hidden="true" />
          </button>

          <div className="grid grid-cols-2 gap-1.5">
            <label className="min-w-0">
              <span className="sr-only">Sort journeys</span>
              <select value={sort} onChange={(event) => setSort(event.target.value)} className={selectClass}>
                {SORTS.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="min-w-0">
              <span className="sr-only">Transfers</span>
              <select
                value={transfers}
                onChange={(event) => setTransfers(event.target.value)}
                className={selectClass}
              >
                {TRANSFERS.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-3">
          {loading && (
            <p className="flex items-center gap-2 py-4 text-[11px] font-semibold text-muted-foreground">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
              Planning your journey…
            </p>
          )}

          {!loading && list.length === 0 && (
            <p className="py-6 text-center text-[12px] leading-snug text-muted-foreground">
              {mode === 'walk'
                ? 'This trip is too far to walk.'
                : transfers === 'any'
                  ? 'No journey found just now. Try a nearby stop or another destination.'
                  : 'No journey with that many transfers. Try Any.'}
            </p>
          )}

          {!loading && list.length > 0 && (
            <div className="space-y-2">
              {list.map((option) => (
                <RouteOptionCard
                  key={option.sig}
                  option={option}
                  selected={option.sig === selectedSig}
                  onSelect={onSelect}
                />
              ))}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}