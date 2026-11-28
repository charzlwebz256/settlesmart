import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react';

export default function KpiCard({ label, value, change, definition, period, unavailable }) {
  const hasChange = typeof change === 'number' && Number.isFinite(change);
  const flat = hasChange && change === 0;

  return (
    <div className="rounded-2xl border border-border/50 bg-card p-4">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{label}</p>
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
  );
}