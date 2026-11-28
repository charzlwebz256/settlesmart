import { useState } from 'react';
import { ArrowDownRight, ArrowUpRight, ChevronRight, Info, Minus } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';

// One metric: the whole card opens its own explanation, and the footer says so
// out loud with a View details button, so nobody has to guess that it is clickable.
export default function KpiCard({
  label,
  value,
  change,
  definition,
  period,
  unavailable,
  calculation,
  source,
  accent = '#279b84',
  share,
  shareLabel,
  index = 0,
}) {
  const [open, setOpen] = useState(false);
  const hasChange = typeof change === 'number' && Number.isFinite(change);
  const flat = hasChange && change === 0;
  const hasShare = typeof share === 'number' && Number.isFinite(share);

  return (
    <>
      <div
        role="button"
        tabIndex={0}
        aria-label={`View details for ${label}`}
        onClick={() => setOpen(true)}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            setOpen(true);
          }
        }}
        className="kpi-card group relative cursor-pointer overflow-hidden rounded-2xl border border-border/50 bg-card p-3 hover:border-primary/40 hover:shadow-lg sm:p-4"
        style={{ boxShadow: `inset 3px 0 0 0 ${accent}`, animationDelay: `${Math.min(index, 14) * 45}ms` }}
      >
        <div className="flex items-start justify-between gap-2">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{label}</p>
          <span
            className="flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors group-hover:bg-muted group-hover:text-primary"
            aria-hidden="true"
          >
            <Info className="h-3.5 w-3.5" />
          </span>
        </div>

        <div className="mt-1.5 flex items-baseline gap-2">
          <span className={`font-heading text-2xl font-bold ${unavailable ? 'text-sm text-muted-foreground' : ''}`}>
            {unavailable ? 'Data unavailable' : value}
          </span>
          {hasChange && !unavailable && (
            <span
              className={`inline-flex items-center gap-0.5 text-[11px] font-semibold ${
                flat ? 'text-muted-foreground' : change > 0 ? 'text-emerald-600' : 'text-destructive'
              }`}
            >
              {flat ? <Minus className="h-3 w-3" /> : change > 0 ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}
              {Math.abs(change)}%
            </span>
          )}
        </div>

        {hasShare && !unavailable && (
          <div className="mt-2 flex items-center gap-1.5">
            <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
              <span
                className="block h-full rounded-full"
                style={{ width: `${Math.min(Math.max(share, 0), 100)}%`, backgroundColor: accent }}
              />
            </span>
            <span className="text-[10px] font-semibold" style={{ color: accent }}>
              {share}%
            </span>
          </div>
        )}

        <p className="mt-1.5 text-[11px] leading-snug text-muted-foreground">
          {hasShare && !unavailable ? shareLabel : definition}
        </p>
        <p className="mt-1 text-[10px] text-muted-foreground/70">{period}</p>

        <div className="mt-2 flex items-center justify-between border-t border-border/40 pt-2">
          <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide text-primary">
            View details <ChevronRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
          </span>
          <span className="h-2 w-2 rounded-full" style={{ backgroundColor: accent }} aria-hidden="true" />
        </div>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle>{label}</DialogTitle>
            <DialogDescription>{definition}</DialogDescription>
          </DialogHeader>
          <div className="space-y-3 text-sm">
            <div className="rounded-xl bg-muted/60 p-3">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Current value</p>
              <p className="font-heading text-lg font-bold">{unavailable ? 'Data unavailable' : value}</p>
              <p className="text-[11px] text-muted-foreground">{period}</p>
              {hasChange && !unavailable && (
                <p className="mt-1 text-[11px] font-semibold text-muted-foreground">
                  {flat ? 'No change' : `${change > 0 ? 'Up' : 'Down'} ${Math.abs(change)}%`} against the previous equal period
                </p>
              )}
            </div>
            {hasShare && !unavailable && (
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Share of the whole</p>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  {share}% {shareLabel}
                </p>
              </div>
            )}
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">How it is calculated</p>
              <p className="text-xs leading-relaxed text-muted-foreground">{calculation || definition}</p>
            </div>
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Where the data comes from</p>
              <p className="text-xs leading-relaxed text-muted-foreground">{source || 'Stored app records.'}</p>
            </div>
            {unavailable && (
              <p className="rounded-xl bg-accent/10 p-2.5 text-[11px] leading-relaxed text-muted-foreground">
                This metric is shown as unavailable instead of zero because the app does not store the data it needs.
              </p>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}