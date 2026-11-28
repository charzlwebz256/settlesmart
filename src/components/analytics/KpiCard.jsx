import { useState } from 'react';
import { ArrowDownRight, ArrowUpRight, Info, Minus } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';

export default function KpiCard({ label, value, change, definition, period, unavailable, calculation, source, accent = '#279b84' }) {
  const [open, setOpen] = useState(false);
  const hasChange = typeof change === 'number' && Number.isFinite(change);
  const flat = hasChange && change === 0;

  return (
    <>
      <div
        className="group relative overflow-hidden rounded-2xl border border-border/50 bg-card p-4 transition-all duration-300 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-lg"
        style={{ boxShadow: 'inset 3px 0 0 0 ' + accent }}
      >
        <div className="flex items-start justify-between gap-2">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{label}</p>
          <button
            type="button"
            onClick={() => setOpen(true)}
            aria-label={`How ${label} is calculated`}
            className="flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-primary"
          >
            <Info className="h-3.5 w-3.5" />
          </button>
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

        <p className="mt-1.5 text-[11px] leading-snug text-muted-foreground">{definition}</p>
        <p className="mt-1 text-[10px] text-muted-foreground/70">{period}</p>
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
            </div>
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