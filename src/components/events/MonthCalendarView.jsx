import { useState } from 'react';
import {
  startOfMonth,
  endOfMonth,
  eachDayOfInterval,
  startOfWeek,
  endOfWeek,
  isSameDay,
  isSameMonth,
  format,
  addMonths,
  subMonths,
} from 'date-fns';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import { itemColor, itemLabel, itemSummary } from '@/lib/calendarItems';

// Month view: every day cell names its events, with the full details on hover
// and in the day list under the calendar.
export default function MonthCalendarView({ itemsByDate = {}, selectedDate, onSelectDate }) {
  const [viewMonth, setViewMonth] = useState(selectedDate || new Date());

  const monthStart = startOfMonth(viewMonth);
  const monthEnd = endOfMonth(viewMonth);
  const calStart = startOfWeek(monthStart, { weekStartsOn: 0 });
  const calEnd = endOfWeek(monthEnd, { weekStartsOn: 0 });
  const days = eachDayOfInterval({ start: calStart, end: calEnd });

  return (
    <div className="bg-card rounded-2xl border border-border/50 overflow-hidden">
      <div className="flex items-center justify-between px-5 py-3 border-b border-border/40">
        <button onClick={() => setViewMonth((m) => subMonths(m, 1))} className="p-1.5 rounded-lg hover:bg-muted transition-colors">
          <ChevronLeft className="w-4 h-4" />
        </button>
        <span className="font-heading font-bold text-sm">{format(viewMonth, 'MMMM yyyy')}</span>
        <button onClick={() => setViewMonth((m) => addMonths(m, 1))} className="p-1.5 rounded-lg hover:bg-muted transition-colors">
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      <div className="grid grid-cols-7 border-b border-border/30">
        {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
          <div key={d} className="text-center text-[10px] font-bold text-muted-foreground py-2">
            {d}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7">
        {days.map((day, i) => {
          const key = format(day, 'yyyy-MM-dd');
          const dayItems = itemsByDate[key] || [];
          const isSelected = selectedDate && isSameDay(day, selectedDate);
          const isToday = isSameDay(day, new Date());
          const inMonth = isSameMonth(day, viewMonth);

          return (
            <button
              key={i}
              onClick={() => onSelectDate(day)}
              className={cn(
                'min-h-[84px] p-1.5 text-left border-b border-r border-border/20 transition-colors hover:bg-muted/50 flex flex-col gap-0.5',
                !inMonth && 'opacity-35',
                isSelected && 'bg-primary/10'
              )}
            >
              <div className="flex items-center gap-0.5">
                <span
                  className={cn(
                    'text-xs font-semibold w-6 h-6 flex items-center justify-center rounded-full',
                    isSelected
                      ? 'bg-primary text-primary-foreground'
                      : isToday
                      ? 'bg-accent text-accent-foreground'
                      : 'text-foreground'
                  )}
                >
                  {format(day, 'd')}
                </span>
              </div>

              <div className="flex flex-col gap-0.5 w-full overflow-hidden">
                {dayItems.slice(0, 3).map((item) => (
                  <div
                    key={item.id}
                    title={itemSummary(item)}
                    className={cn(
                      'text-[9px] font-semibold text-white rounded px-1 truncate leading-4',
                      itemColor(item)
                    )}
                  >
                    {itemLabel(item)}
                  </div>
                ))}
                {dayItems.length > 3 && (
                  <span className="text-[9px] text-muted-foreground font-medium">+{dayItems.length - 3} more</span>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}