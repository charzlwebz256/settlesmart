import { useState } from 'react';
import { format, addDays, startOfDay, isSameDay } from 'date-fns';
import { cn } from '@/lib/utils';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { itemColor, itemSummary } from '@/lib/calendarItems';

// Week view: one row per day, each listing its events by name with time and
// place, so nothing has to be opened to know what is on.
export default function CalendarStrip({ selectedDate, onSelectDate, itemsByDate = {} }) {
  const [weekStart, setWeekStart] = useState(startOfDay(selectedDate || new Date()));

  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
  const today = new Date();

  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <button
          onClick={() => setWeekStart((d) => addDays(d, -7))}
          className="p-1.5 rounded-lg hover:bg-muted transition-colors"
        >
          <ChevronLeft className="w-4 h-4 text-muted-foreground" />
        </button>
        <span className="text-xs font-semibold text-muted-foreground">
          {format(days[0], 'MMM d')} – {format(days[6], 'MMM d, yyyy')}
        </span>
        <button
          onClick={() => setWeekStart((d) => addDays(d, 7))}
          className="p-1.5 rounded-lg hover:bg-muted transition-colors"
        >
          <ChevronRight className="w-4 h-4 text-muted-foreground" />
        </button>
      </div>

      <div className="divide-y divide-border/40">
        {days.map((day) => {
          const key = format(day, 'yyyy-MM-dd');
          const items = itemsByDate[key] || [];
          const active = isSameDay(day, selectedDate);
          const isToday = isSameDay(day, today);

          return (
            <button
              key={key}
              onClick={() => onSelectDate(day)}
              className={cn(
                'w-full flex gap-3 py-2.5 px-2 rounded-xl text-left transition-colors',
                active ? 'bg-primary/10' : 'hover:bg-muted/50'
              )}
            >
              <div className="flex-shrink-0 w-12 text-center">
                <p className={cn('text-[10px] uppercase font-bold', isToday ? 'text-accent' : 'text-muted-foreground')}>
                  {format(day, 'EEE')}
                </p>
                <p
                  className={cn(
                    'text-lg font-bold leading-none',
                    active ? 'text-primary' : isToday ? 'text-accent' : 'text-foreground'
                  )}
                >
                  {format(day, 'd')}
                </p>
              </div>

              <div className="flex-1 min-w-0 space-y-1">
                {items.length === 0 ? (
                  <p className="text-[11px] text-muted-foreground py-1.5">No events</p>
                ) : (
                  items.map((item) => (
                    <div key={item.id} className="flex items-start gap-1.5" title={itemSummary(item)}>
                      <span className={cn('mt-1.5 w-1.5 h-1.5 rounded-full flex-shrink-0', itemColor(item))} />
                      <div className="min-w-0">
                        <p className="text-xs font-semibold truncate">
                          {item.flag ? `${item.flag} ` : ''}
                          {item.title}
                        </p>
                        {(item.time || item.location) && (
                          <p className="text-[10px] text-muted-foreground truncate">
                            {[item.time, item.endTime ? `– ${item.endTime}` : null, item.location]
                              .filter(Boolean)
                              .join(' · ')}
                          </p>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}