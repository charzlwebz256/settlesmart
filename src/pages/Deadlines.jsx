import { useMemo, useState } from 'react';
import { CalendarDays, Info } from 'lucide-react';
import { cn } from '@/lib/utils';
import DeadlineCard from '@/components/deadlines/DeadlineCard';
import { DEADLINE_CATEGORIES, NEWCOMER_DEADLINES_2027 } from '@/data/newcomerDeadlines2027';

// The 2027 dates that matter, in one place: filterable by what they are about,
// each one linked to the official page it came from.
export default function Deadlines() {
  const [category, setCategory] = useState('all');

  const items = useMemo(() => {
    const list = [...NEWCOMER_DEADLINES_2027].sort((a, b) => a.date.localeCompare(b.date));
    return category === 'all' ? list : list.filter((item) => item.category === category);
  }, [category]);

  const labelOf = (id) => DEADLINE_CATEGORIES.find((entry) => entry.id === id)?.label || id;

  return (
    <div className="mx-auto max-w-3xl space-y-4 px-4 py-6">
      <header className="space-y-2">
        <p className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wide text-primary">
          <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
          2027 newcomer deadlines
        </p>
        <h1 className="font-heading text-2xl font-bold leading-tight text-foreground">
          The dates to have in your calendar
        </h1>
        <p className="text-sm leading-relaxed text-muted-foreground">
          Tax returns, benefit payments and school applications, with the official page for each
          one. Every date here was checked against its source; anything that could not be confirmed
          is left out rather than guessed.
        </p>
      </header>

      <div className="flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={() => setCategory('all')}
          aria-pressed={category === 'all'}
          className={cn(
            'min-h-[36px] rounded-full border px-3 text-[12px] font-semibold transition-colors',
            category === 'all'
              ? 'border-primary bg-primary text-primary-foreground'
              : 'border-border/60 text-foreground hover:bg-muted'
          )}
        >
          All dates
        </button>
        {DEADLINE_CATEGORIES.map((entry) => (
          <button
            key={entry.id}
            type="button"
            onClick={() => setCategory(entry.id)}
            aria-pressed={category === entry.id}
            className={cn(
              'min-h-[36px] rounded-full border px-3 text-[12px] font-semibold transition-colors',
              category === entry.id
                ? 'border-primary bg-primary text-primary-foreground'
                : 'border-border/60 text-foreground hover:bg-muted'
            )}
          >
            {entry.label}
          </button>
        ))}
      </div>

      {items.length === 0 ? (
        <div className="flex items-start gap-2.5 rounded-2xl border border-border/60 bg-muted/40 p-4">
          <Info className="mt-0.5 h-4 w-4 flex-shrink-0 text-muted-foreground" aria-hidden="true" />
          <p className="text-xs leading-relaxed text-muted-foreground">
            No {labelOf(category).toLowerCase()} deadline is confirmed for 2027 yet. Rather than guess
            a date, nothing is listed here.
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {items.map((item) => (
            <DeadlineCard key={item.id} item={item} categoryLabel={labelOf(item.category)} />
          ))}
        </div>
      )}

      <p className="rounded-2xl border border-border/50 bg-muted/30 p-3 text-[11px] leading-relaxed text-muted-foreground">
        Dates can move when a deadline falls on a weekend or a public holiday. Always confirm on the
        official page linked beside each date before you rely on it.
      </p>
    </div>
  );
}