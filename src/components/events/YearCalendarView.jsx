import { useState } from 'react';
import {
  format,
  addYears,
  subYears,
  eachMonthOfInterval,
  startOfMonth,
  endOfMonth,
  eachDayOfInterval,
  startOfWeek,
  endOfWeek,
  isSameDay,
  isSameMonth,
  parseISO,
} from 'date-fns';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import { itemColor, itemLabel, itemSummary } from '@/lib/calendarItems';

// Year view: a small calendar per month with the month's events listed by name
// underneath, so the whole year reads without opening anything.
export default function YearCalendarView({ itemsByDate = {}, selectedDate, onSelectDate }) {
  const [viewYear, setViewYear] = useState(selectedDate ? new Date(selectedDate) : new Date());

  const yearStart = new Date(viewYear.getFullYear(), 0, 1);
  const yearEnd = new Date(viewYear.getFullYear(), 11, 31);
  const months = eachMonthOfInterval({ start: yearStart, end: yearEnd });

  const itemsByMonth = {};
  Object.entries(itemsByDate).forEach(([key, dayItems]) => {
    const monthKey = key.slice(0, 7);
    if (!itemsByMonth[monthKey]) itemsByMonth[monthKey] = [];
    itemsByMonth[monthKey].push(...dayItems);
  });

  return (
    <div className="bg-card rounded-2xl border border-border/50 overflow-hidden">
      <div className="flex items-center justify-between px-5 py-3 border-b border-border/40">
        <button onClick={() => setViewYear((y) => subYears(y, 1))} className="p-1.5 rounded-lg hover:bg-muted transition-colors">
          <ChevronLeft className="w-4 h-4" />
        </button>
        <span className="font-heading font-bold text-lg">{viewYear.getFullYear()}</span>
        <button onClick={() => setViewYear((y) => addYears(y, 1))} className="p-1.5 rounded-lg hover:bg-muted transition-colors">
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 p-4">
        {months.map((month, monthIdx) => {
          const monthStartDay = startOfMonth(month);
          const monthEndDay = endOfMonth(month);
          const calStart = startOfWeek(monthStartDay, { weekStartsOn: 0 });
          const calEnd = endOfWeek(monthEndDay, { weekStartsOn: 0 });
          const days = eachDayOfInterval({ start: calStart, end: calEnd });
          const monthItems = itemsByMonth[format(month, 'yyyy-MM')] || [];

          return (
            <div key={monthIdx} className="border border-border/30 rounded-xl p-2 flex flex-col">
              <div className="text-center font-bold text-xs mb-2 text-foreground">{format(month, 'MMM')}</div>

              <div className="grid grid-cols-7 gap-0.5">
                {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => (
                  <div key={i} className="text-[8px] font-bold text-muted-foreground text-center py-0.5">
                    {d}
                  </div>
                ))}
                {days.map((day, i) => {
                  const key = format(day, 'yyyy-MM-dd');
                  const dayItems = itemsByDate[key] || [];
                  const isToday = isSameDay(day, new Date());
                  const inMonth = isSameMonth(day, month);

                  return (
                    <button
                      key={i}
                      onClick={() => onSelectDate(day)}
                      className={cn(
                        'text-[8px] p-0.5 text-center rounded transition-colors hover:bg-muted/50',
                        !inMonth && 'opacity-30',
                        isToday && 'bg-accent text-accent-foreground font-bold'
                      )}
                    >
                      {format(day, 'd')}
                      {dayItems.length > 0 && (
                        <div className="flex gap-px justify-center mt-0.5">
                          {dayItems.slice(0, 3).map((item, j) => (
                            <div key={j} className={cn('w-1 h-1 rounded-full', itemColor(item))} />
                          ))}
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>

              <ul className="mt-2 space-y-1 border-t border-border/30 pt-2">
                {monthItems.slice(0, 4).map((item) => (
                  <li key={item.id} className="flex items-start gap-1" title={itemSummary(item)}>
                    <span className={cn('mt-1 w-1.5 h-1.5 rounded-full flex-shrink-0', itemColor(item))} />
                    <button
                      onClick={() => onSelectDate(parseISO(item.date))}
                      className="text-[9px] leading-tight text-left truncate hover:underline"
                    >
                      <span className="font-bold">{format(parseISO(item.date), 'd')}</span> {itemLabel(item)}
                    </button>
                  </li>
                ))}
                {monthItems.length > 4 && (
                  <li className="text-[9px] text-muted-foreground font-medium">+{monthItems.length - 4} more</li>
                )}
                {monthItems.length === 0 && (
                  <li className="text-[9px] text-muted-foreground">Nothing scheduled</li>
                )}
              </ul>
            </div>
          );
        })}
      </div>
    </div>
  );
}