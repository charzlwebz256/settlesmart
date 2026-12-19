import { useState, useMemo } from 'react';
import usePageSeo from '@/hooks/usePageSeo';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { isSameDay, parseISO, startOfDay, format } from 'date-fns';
import { Loader2, CalendarDays, MapPin, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import AddEventModal from '@/components/events/AddEventModal';
import { cn } from '@/lib/utils';
import { motion, AnimatePresence } from 'framer-motion';
import CalendarStrip from '@/components/events/CalendarStrip';
import MonthCalendarView from '@/components/events/MonthCalendarView';
import YearCalendarView from '@/components/events/YearCalendarView';
import EventCard from '@/components/events/EventCard';
import UpcomingReminders from '@/components/events/UpcomingReminders';
import EventbriteFeed from '@/components/events/EventbriteFeed';
import MyGoogleCalendar from '@/components/events/MyGoogleCalendar';
import CalendarItemCard from '@/components/events/CalendarItemCard';
import useMyGoogleCalendar from '@/hooks/useMyGoogleCalendar';
import { buildCalendarItems, groupByDate } from '@/lib/calendarItems';
import { getHolidays } from '@/lib/holidays';
import { useLocation_ } from '@/lib/LocationContext';
import { CONSENT_TYPES } from '@/lib/consent';
import { useConsent } from '@/hooks/useConsent';

const CATEGORIES = [
  { value: 'all', label: 'All' },
  { value: 'orientation', label: '🧭 Orientation' },
  { value: 'workshop', label: '🛠 Workshop' },
  { value: 'language', label: '💬 Language' },
  { value: 'employment', label: '💼 Employment' },
  { value: 'community', label: '🤝 Community' },
  { value: 'health', label: '🧠 Health' },
  { value: 'legal', label: '⚖️ Legal' },
  { value: 'housing', label: '🏠 Housing' },
];

export default function Events() {
  usePageSeo({
    title: 'Free newcomer and community events — SettleSmart',
    description: 'Orientation sessions, language circles, job fairs and family meetups near you, free to attend.',
    path: '/events',
  });
  const queryClient = useQueryClient();
  const [selectedDate, setSelectedDate] = useState(startOfDay(new Date()));
  const [category, setCategory] = useState('all');
  const [viewAll, setViewAll] = useState(true);
  const [past, setPast] = useState(false);
  const [calView, setCalView] = useState('strip'); // 'strip' | 'month' | 'year'
  const [showAddModal, setShowAddModal] = useState(false);
  // Reminder emails are answered once, and a decline is never re-asked.
  const reminderConsent = useConsent(CONSENT_TYPES.EVENT_REMINDER, '/events');
  const { city, province, isDetecting: cityLoading } = useLocation_();
  const source = city ? 'gps' : null;

  const { data: user } = useQuery({
    queryKey: ['currentUser'],
    queryFn: () => base44.auth.me(),
  });

  // Only genuine community events belong in this public list. Personal Google
  // Calendar entries (birthdays, private reminders) stay in the visitor's own
  // calendar sync and are never mixed in here.
  const { data: events, isLoading } = useQuery({
    queryKey: ['events'],
    queryFn: async () => {
      const rows = await base44.entities.Event.list('date', 200);
      // Personal calendar entries are only ever read live for the signed-in
      // person, never stored here. This guard keeps any legacy sync record out
      // of the public list as well.
      return rows.filter((event) =>
        !(event.tags || []).includes('google-calendar-sync') &&
        !/google calendar/i.test(event.organizer || '')
      );
    },
    initialData: [],
  });

  const { data: savedEvents } = useQuery({
    queryKey: ['savedEvents'],
    queryFn: async () => {
      const user = await base44.auth.me();
      return base44.entities.SavedEvent.filter({ created_by: user.email });
    },
    initialData: [],
  });

  const google = useMyGoogleCalendar();

  const savedIds = new Set(savedEvents.map(s => s.event_id));

  const handleSave = async (event, remind = false) => {
    const wasSaved = savedIds.has(event.id);
    const previous = queryClient.getQueryData(['savedEvents']);
    if (wasSaved) {
      const existing = savedEvents.find(s => s.event_id === event.id);
      queryClient.setQueryData(['savedEvents'], old => (old || []).filter(s => s.event_id !== event.id));
      try {
        if (existing) await base44.entities.SavedEvent.delete(existing.id);
      } catch {
        queryClient.setQueryData(['savedEvents'], previous);
      }
    } else {
      queryClient.setQueryData(['savedEvents'], old => [...(old || []), { id: 'optimistic-' + event.id, event_id: event.id, notify: !!remind }]);
      try {
        await base44.entities.SavedEvent.create({
          event_id: event.id,
          notify: !!remind,
          event_title: event.title,
          event_date: event.date,
          event_time: event.time || '',
          location: event.location || (event.is_online ? 'Online' : ''),
        });

      } catch {
        queryClient.setQueryData(['savedEvents'], previous);
      }
    }
    queryClient.invalidateQueries({ queryKey: ['savedEvents'] });
  };

  const handleSetReminder = async (event) => {
    // Declined reminders: nothing is set, and the card says why.
    if (!reminderConsent.granted) return;
    if (savedIds.has(event.id)) {
      const existing = savedEvents.find(s => s.event_id === event.id);
      if (existing && !existing.notify) {
        await base44.entities.SavedEvent.update(existing.id, { notify: true });
      }
    } else {
      await base44.entities.SavedEvent.create({
        event_id: event.id,
        notify: true,
        event_title: event.title,
        event_date: event.date,
        event_time: event.time || '',
        location: event.location || (event.is_online ? 'Online' : ''),
      });
    }
    queryClient.invalidateQueries({ queryKey: ['savedEvents'] });
  };

  const handleToggleNotify = async (saved) => {
    await base44.entities.SavedEvent.update(saved.id, { notify: !saved.notify });
    queryClient.invalidateQueries({ queryKey: ['savedEvents'] });
  };

  const handleRemove = async (saved) => {
    const previous = queryClient.getQueryData(['savedEvents']);
    queryClient.setQueryData(['savedEvents'], old => (old || []).filter(s => s.id !== saved.id));
    try {
      await base44.entities.SavedEvent.delete(saved.id);
    } catch {
      queryClient.setQueryData(['savedEvents'], previous);
    }
    queryClient.invalidateQueries({ queryKey: ['savedEvents'] });
  };

  // Canada and Uganda public holidays, built across a wide range of years so
  // the year view can be browsed in both directions.
  const holidays = useMemo(() => {
    const year = new Date().getFullYear();
    return getHolidays(new Date(year - 2, 0, 1), new Date(year + 3, 11, 31), 'Both');
  }, []);

  // Community events, the visitor's own Google Calendar events and holidays in
  // one list, which every calendar view reads from.
  const calendarItems = useMemo(
    () => buildCalendarItems({ communityEvents: events, googleEvents: google.events, holidays }),
    [events, google.events, holidays]
  );

  const itemsByDate = useMemo(() => groupByDate(calendarItems), [calendarItems]);

  const selectedKey = format(selectedDate, 'yyyy-MM-dd');

  const filtered = useMemo(() => {
    return events.filter(e => {
      const catMatch = category === 'all' || e.category === category;
      const cityMatch = !city || e.city?.toLowerCase() === city.toLowerCase() || !e.city;
      let dateMatch = true;
      if (!viewAll && !past) {
        try { dateMatch = isSameDay(parseISO(e.date), selectedDate); } catch { dateMatch = false; }
      }
      return catMatch && dateMatch && cityMatch;
    });
  }, [events, category, selectedDate, viewAll, past, city]);

  // "All upcoming" means from today onwards, never a list that opens on past events.
  const todayKey = format(new Date(), 'yyyy-MM-dd');

  // Everything shown for the chosen day, every upcoming item from today, or the
  // past list. Past events only ever appear in their own view, newest first.
  const dayItems = useMemo(() => {
    let base;
    if (past) {
      base = calendarItems
        .filter((item) => item.kind !== 'holiday' && item.date < todayKey)
        .sort((a, b) => b.date.localeCompare(a.date) || (b.time || '').localeCompare(a.time || ''));
    } else if (viewAll) {
      base = calendarItems.filter((item) => item.kind !== 'holiday' && item.date >= todayKey);
    } else {
      base = itemsByDate[selectedKey] || [];
    }
    const allowed = new Set(filtered.map((event) => event.id));
    return base.filter((item) => item.kind !== 'community' || allowed.has(item.event.id));
  }, [past, viewAll, calendarItems, itemsByDate, selectedKey, filtered, todayKey]);

  return (
    <div className="max-w-5xl mx-auto px-4 py-6 pb-8">
      {/* Header */}
      <div className="mb-6">
        <div className="flex items-center justify-between">
          <h1 className="font-heading font-bold text-2xl md:text-3xl mb-1 flex items-center gap-2">
            <CalendarDays className="w-6 h-6 text-primary" />
            Free newcomer and community events
          </h1>
          {user?.role === 'admin' && (
            <div className="flex gap-2">
              <Button size="sm" onClick={() => setShowAddModal(true)} className="gap-1.5 rounded-xl">
                <Plus className="w-4 h-4" />
                Add Event
              </Button>
            </div>
          )}
        </div>
        <p className="text-muted-foreground text-sm mb-1">
          Orientation sessions, language circles, job fairs and family meetups near you. Your own Google Calendar
          stays private to you.
        </p>
        <div className="flex items-center gap-1.5 text-muted-foreground text-sm">
          {cityLoading ? (
            <><Loader2 className="w-3.5 h-3.5 animate-spin" /> Detecting your location...</>
          ) : (
            <><MapPin className="w-3.5 h-3.5 text-primary" />
            Showing events near <span className="font-medium text-foreground">{city}{province ? `, ${province}` : ''}</span>
            {source === 'ip' && <span className="text-[10px] text-muted-foreground/70">(via IP)</span>}
            {source === 'fallback' && <span className="text-[10px] text-muted-foreground/70">(default)</span>}
            </>
          )}
        </div>
      </div>

      {/* Personal Google Calendar sync, signed-in visitors only */}
      {user && <MyGoogleCalendar calendar={google} />}

      {/* Reminders panel */}
      {savedEvents.length > 0 && (
        <div className="mb-6">
          <UpcomingReminders
            savedEvents={savedEvents}
            allEvents={events}
            onToggleNotify={handleToggleNotify}
            onRemove={handleRemove}
          />
        </div>
      )}

      {/* Calendar view toggle */}
      <div className="flex gap-1 bg-muted rounded-xl p-1 self-start mb-3 w-fit">
        <button onClick={() => setCalView('strip')}
          className={cn("text-xs px-3 py-1.5 min-h-[44px] rounded-lg font-semibold transition-all",
            calView === 'strip' ? "bg-card shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground")}>
          Week Strip
        </button>
        <button onClick={() => setCalView('month')}
          className={cn("text-xs px-3 py-1.5 min-h-[44px] rounded-lg font-semibold transition-all",
            calView === 'month' ? "bg-card shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground")}>
          Month View
        </button>
        <button onClick={() => setCalView('year')}
          className={cn("text-xs px-3 py-1.5 min-h-[44px] rounded-lg font-semibold transition-all",
            calView === 'year' ? "bg-card shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground")}>
          Year View
        </button>
      </div>

      {/* Colour key for the three kinds of entries on the calendar */}
      <div className="flex flex-wrap items-center gap-3 mb-3 text-[10px] text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-primary" /> Community events
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-indigo-500" /> My Google Calendar
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-amber-500" /> 🇨🇦 Canada holidays
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-amber-500" /> 🇺🇬 Uganda holidays
        </span>
      </div>

      {/* Calendar */}
      <div className="mb-4">
        {calView === 'strip' ? (
          <div className="bg-card rounded-2xl border border-border/50 p-4">
            <CalendarStrip
              selectedDate={selectedDate}
              onSelectDate={(d) => { setSelectedDate(d); setViewAll(false); setPast(false); }}
              itemsByDate={itemsByDate}
            />
          </div>
        ) : calView === 'month' ? (
          <MonthCalendarView
            itemsByDate={itemsByDate}
            selectedDate={selectedDate}
            onSelectDate={(d) => { setSelectedDate(d); setViewAll(false); setPast(false); }}
          />
        ) : (
          <YearCalendarView
            itemsByDate={itemsByDate}
            selectedDate={selectedDate}
            onSelectDate={(d) => { setSelectedDate(d); setViewAll(false); setPast(false); }}
          />
        )}
      </div>

      {/* View toggle with date display */}
      <div className="flex items-center justify-between mb-3">
        <div className="flex gap-2">
          <button
            onClick={() => { setPast(false); setViewAll(false); }}
            className={cn("text-xs px-3 py-1.5 rounded-lg font-medium transition-all",
              !viewAll && !past ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:bg-muted/80")}
          >
            Selected Day
          </button>
          <button
            onClick={() => { setPast(false); setViewAll(true); }}
            className={cn("text-xs px-3 py-1.5 rounded-lg font-medium transition-all",
              viewAll && !past ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:bg-muted/80")}
          >
            All Upcoming
          </button>
          <button
            onClick={() => { setPast(true); setViewAll(true); }}
            className={cn("text-xs px-3 py-1.5 rounded-lg font-medium transition-all",
              past ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:bg-muted/80")}
          >
            Past events
          </button>
        </div>
        <div className="flex items-center gap-2">
          {!viewAll && !past && (
            <span className="text-xs font-semibold text-primary bg-primary/10 px-2 py-1 rounded-lg">
              {format(selectedDate, 'EEE, MMM d')}
            </span>
          )}
          <span className="text-xs text-muted-foreground">{dayItems.length} event{dayItems.length !== 1 ? 's' : ''}</span>
        </div>
      </div>

      {/* Selected Date Header */}
      {!viewAll && !past && (
        <div className="mb-4">
          <div className="bg-card rounded-xl border border-border/50 p-3 flex items-center gap-3">
            <CalendarDays className="w-5 h-5 text-primary" />
            <div>
              <p className="text-xs font-medium text-muted-foreground">Events on</p>
              <p className="text-sm font-bold text-foreground">{format(selectedDate, 'EEEE, MMMM d, yyyy')}</p>
            </div>
          </div>
        </div>
      )}

      {/* Category Filter */}
      <div className="flex gap-2 overflow-x-auto pb-2 mb-5 scrollbar-hide">
        {CATEGORIES.map(cat => (
          <button
            key={cat.value}
            onClick={() => setCategory(cat.value)}
            className={cn(
              "flex-shrink-0 px-3 py-1.5 min-h-[44px] rounded-xl text-xs font-semibold transition-all whitespace-nowrap",
              category === cat.value
                ? "bg-primary text-primary-foreground"
                : "bg-card border border-border/50 text-muted-foreground hover:border-primary/30"
            )}
          >
            {cat.label}
          </button>
        ))}
      </div>

      {/* Eventbrite Live Feed */}
      <div className="mb-6">
        {!cityLoading && city && <EventbriteFeed city={city} />}
      </div>

      {/* Events Grid */}
      {isLoading ? (
        <div className="flex justify-center py-20">
          <Loader2 className="w-6 h-6 animate-spin text-primary" />
        </div>
      ) : dayItems.length === 0 ? (
        <div className="text-center py-16">
          <div className="text-4xl mb-4">📅</div>
          <h3 className="font-heading font-bold text-lg mb-2">
            {past ? 'No past events found' : 'No events found'}
          </h3>
          <p className="text-muted-foreground text-sm">
            {past
              ? 'There are no earlier events with this category filter.'
              : viewAll
                ? 'No upcoming events match this filter. Try another category, or check Past events.'
                : 'No events on this day. Try "All Upcoming" or another date.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <AnimatePresence>
            {dayItems.map((item, i) => (
              <motion.div
                key={item.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ delay: i * 0.04 }}
              >
                {item.kind === 'community' ? (
                  <EventCard
                    event={item.event}
                    saved={savedIds.has(item.event.id)}
                    onSave={handleSave}
                    onSetReminder={handleSetReminder}
                    reminderConsent={reminderConsent}
                  />
                ) : (
                  <CalendarItemCard item={item} />
                )}
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      )}
      <AddEventModal
        open={showAddModal}
        onClose={() => setShowAddModal(false)}
        onCreated={() => queryClient.invalidateQueries({ queryKey: ['events'] })}
      />
    </div>
  );
}