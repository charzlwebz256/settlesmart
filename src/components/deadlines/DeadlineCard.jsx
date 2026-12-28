import { CalendarPlus, ExternalLink, ShieldCheck } from 'lucide-react';
import { cn } from '@/lib/utils';
import { deadlineCalendarUrl } from '@/data/newcomerDeadlines2027';

const CATEGORY_STYLE = {
  immigration: 'bg-indigo-500/10 text-indigo-700 dark:text-indigo-300',
  tax: 'bg-amber-500/10 text-amber-700 dark:text-amber-300',
  school: 'bg-blue-500/10 text-blue-700 dark:text-blue-300',
  benefits: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
  housing: 'bg-fuchsia-500/10 text-fuchsia-700 dark:text-fuchsia-300',
};

function dateLabel(date) {
  const at = new Date(`${date}T12:00:00Z`);
  return at.toLocaleDateString('en-CA', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

// One dated deadline: what it is, who it applies to, the official source it came
// from, and a way to put it in the calendar before it slips.
export default function DeadlineCard({ item, categoryLabel }) {
  const calendarUrl = deadlineCalendarUrl(item);

  return (
    <article className="flex flex-col gap-2 rounded-2xl border border-border/60 bg-card p-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="rounded-lg bg-primary/10 px-2 py-1 text-[11px] font-bold text-primary">
          {dateLabel(item.date)}
        </span>
        <span
          className={cn(
            'rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide',
            CATEGORY_STYLE[item.category] || 'bg-muted text-muted-foreground'
          )}
        >
          {categoryLabel || item.category}
        </span>
      </div>

      <h3 className="font-heading text-sm font-bold leading-snug text-foreground">{item.title}</h3>
      <p className="text-xs leading-relaxed text-muted-foreground">{item.summary}</p>

      <p className="text-[11px] leading-snug text-muted-foreground">
        <span className="font-semibold text-foreground">Who it applies to: </span>
        {item.appliesTo}
      </p>

      <div className="mt-1 flex flex-wrap items-center gap-2 border-t border-border/40 pt-2.5">
        <a
          href={item.sourceUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-[32px] items-center gap-1 text-[11px] font-semibold text-primary transition-opacity hover:opacity-70"
        >
          <ShieldCheck className="h-3 w-3" aria-hidden="true" />
          {item.sourceLabel}
          <ExternalLink className="h-3 w-3 opacity-70" aria-hidden="true" />
        </a>
        {calendarUrl && (
          <a
            href={calendarUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="ml-auto inline-flex min-h-[34px] items-center gap-1.5 rounded-xl border border-input px-3 text-[11px] font-semibold text-foreground transition-colors hover:bg-muted"
          >
            <CalendarPlus className="h-3.5 w-3.5" aria-hidden="true" />
            Add to calendar
          </a>
        )}
      </div>
    </article>
  );
}