import { format, isValid } from 'date-fns';

// Community events keep their own category colours. Google Calendar events and
// holidays use fixed colours so they never look like community events.
export const CATEGORY_COLORS = {
  orientation: 'bg-blue-500',
  workshop: 'bg-orange-500',
  language: 'bg-teal-500',
  employment: 'bg-violet-500',
  community: 'bg-pink-500',
  health: 'bg-rose-500',
  legal: 'bg-yellow-600',
  housing: 'bg-emerald-500',
  social: 'bg-purple-500',
};

export const GOOGLE_COLOR = 'bg-indigo-500';
export const HOLIDAY_COLOR = 'bg-amber-500';

export function toDateKey(value) {
  if (!value) return null;
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const date = value instanceof Date ? value : new Date(value);
  if (!isValid(date)) return null;
  return format(date, 'yyyy-MM-dd');
}

export function itemColor(item) {
  if (item.kind === 'holiday') return HOLIDAY_COLOR;
  if (item.kind === 'google') return GOOGLE_COLOR;
  return CATEGORY_COLORS[item.category] || 'bg-primary';
}

function formatTime(iso) {
  const date = new Date(iso);
  if (!isValid(date)) return null;
  return date.toLocaleTimeString('en-CA', { hour: 'numeric', minute: '2-digit' });
}

// One line for compact cells: flag, name and start time.
export function itemLabel(item) {
  const time = item.time && item.time !== 'All day' ? ` · ${item.time}` : '';
  return `${item.flag ? `${item.flag} ` : ''}${item.title}${time}`;
}

// Longer line used as the hover title in the compact views.
export function itemSummary(item) {
  return [itemLabel(item), item.endTime, item.location, item.description]
    .filter(Boolean)
    .join(' · ');
}

export function buildCalendarItems({ communityEvents = [], googleEvents = [], holidays = [] }) {
  const items = [];

  communityEvents.forEach((event) => {
    const date = toDateKey(event.date);
    if (!date) return;
    items.push({
      id: `community-${event.id}`,
      kind: 'community',
      date,
      title: event.title,
      time: event.time || null,
      endTime: event.end_time || null,
      location: event.is_online ? 'Online' : event.location || null,
      description: event.description || null,
      category: event.category,
      event,
    });
  });

  googleEvents.forEach((event) => {
    const date = toDateKey(event.start);
    if (!date) return;
    items.push({
      id: `google-${event.id}`,
      kind: 'google',
      date,
      title: event.title || 'Untitled event',
      time: event.is_all_day ? 'All day' : formatTime(event.start),
      endTime: event.is_all_day || !event.end ? null : formatTime(event.end),
      location: event.location || null,
      description: event.description || null,
    });
  });

  holidays.forEach((holiday) => {
    const date = toDateKey(holiday.date);
    if (!date) return;
    items.push({
      id: `holiday-${holiday.country}-${date}-${holiday.name}`,
      kind: 'holiday',
      date,
      title: holiday.name,
      time: null,
      endTime: null,
      location: null,
      description: `${holiday.country} public holiday`,
      country: holiday.country,
      flag: holiday.country === 'Canada' ? '🇨🇦' : '🇺🇬',
    });
  });

  return items.sort((a, b) => {
    if (a.date !== b.date) return a.date.localeCompare(b.date);
    return (a.time || '').localeCompare(b.time || '') || a.title.localeCompare(b.title);
  });
}

export function groupByDate(items) {
  const map = {};
  items.forEach((item) => {
    if (!map[item.date]) map[item.date] = [];
    map[item.date].push(item);
  });
  return map;
}