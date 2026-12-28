import { Bell, Bookmark, X } from 'lucide-react';

// The commutes this person saved: one tap plans the trip again, the bell sets a
// reminder before the bus leaves, and the cross forgets it.
export default function SavedJourneys({ journeys = [], onPick, onRemind, onRemove }) {
  if (!journeys.length) return null;

  return (
    <section className="rounded-2xl border border-border/60 bg-card p-2">
      <p className="px-1 pb-1 text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
        Saved journeys
      </p>
      <ul className="space-y-0.5">
        {journeys.map((journey) => (
          <li key={journey.id} className="flex items-center gap-0.5">
            <button
              type="button"
              onClick={() => onPick?.(journey)}
              className="flex min-h-[44px] min-w-0 flex-1 items-center gap-2 rounded-xl px-2 text-left transition-colors hover:bg-muted"
            >
              <Bookmark className="h-3.5 w-3.5 flex-shrink-0 text-primary" aria-hidden="true" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[12px] font-semibold leading-snug text-foreground">
                  {journey.nickname}
                </span>
                <span className="block truncate text-[10px] leading-snug text-muted-foreground">
                  {journey.to?.name || 'Destination'}
                  {journey.depart_label ? ` · leaves ${journey.depart_label}` : ''}
                </span>
              </span>
            </button>
            <button
              type="button"
              onClick={() => onRemind?.(journey)}
              aria-label={`Set a reminder for ${journey.nickname}`}
              title="Remind me before it leaves"
              className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-primary"
            >
              <Bell className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => onRemove?.(journey)}
              aria-label={`Remove ${journey.nickname}`}
              className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-destructive"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}