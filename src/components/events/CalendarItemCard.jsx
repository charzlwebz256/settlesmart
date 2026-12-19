import { Calendar, Clock, MapPin } from 'lucide-react';
import { cn } from '@/lib/utils';
import { itemColor } from '@/lib/calendarItems';

// A Google Calendar event or a holiday, shown with its full details next to
// the community events of the selected day.
export default function CalendarItemCard({ item }) {
  const isHoliday = item.kind === 'holiday';

  return (
    <div className="bg-card rounded-2xl border border-border/50 overflow-hidden h-full flex flex-col">
      <div className={cn('h-1.5 w-full', itemColor(item))} />
      <div className="p-4 flex-1">
        <span
          className={cn(
            'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold text-white',
            itemColor(item)
          )}
        >
          {isHoliday ? (
            <>
              {item.flag} {item.country} holiday
            </>
          ) : (
            <>
              <Calendar className="w-3 h-3" /> Google Calendar
            </>
          )}
        </span>

        <h3 className="font-heading font-bold text-sm mt-2">{item.title}</h3>

        {item.time && (
          <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1">
            <Clock className="w-3 h-3" />
            {item.time}
            {item.endTime ? ` – ${item.endTime}` : ''}
          </p>
        )}

        {item.location && (
          <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1">
            <MapPin className="w-3 h-3" /> {item.location}
          </p>
        )}

        {item.description && (
          <p className="text-xs text-muted-foreground mt-2 max-h-32 overflow-y-auto whitespace-pre-line">
            {item.description}
          </p>
        )}
      </div>
    </div>
  );
}