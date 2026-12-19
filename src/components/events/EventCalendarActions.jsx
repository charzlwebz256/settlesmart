import { CalendarPlus, Download } from 'lucide-react';
import { cn } from '@/lib/utils';
import { googleCalendarUrl, downloadEventIcs } from '@/lib/eventCalendar';

// One-click add to the visitor's own Google Calendar, with a downloadable .ics
// for everyone else. It only opens a prefilled link or saves a file, so it
// never touches the app's own calendar data.
export default function EventCalendarActions({ event, className }) {
  const url = googleCalendarUrl(event);
  if (!url) return null;

  return (
    <div className={cn('flex flex-wrap gap-2', className)}>
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-border/60 px-2.5 min-h-[36px] text-xs font-semibold text-muted-foreground transition-colors hover:border-primary/30 hover:text-primary"
      >
        <CalendarPlus className="h-3.5 w-3.5" />
        Add to Google Calendar
      </a>
      <button
        type="button"
        onClick={() => downloadEventIcs(event)}
        title="Download this event as an .ics file"
        className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-border/60 px-2.5 min-h-[36px] text-xs font-medium text-muted-foreground transition-colors hover:border-primary/30 hover:text-primary"
      >
        <Download className="h-3.5 w-3.5" />
        .ics
      </button>
    </div>
  );
}