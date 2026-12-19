import { format, parseISO, addHours, isValid } from 'date-fns';

// "1:00 PM", "6:30 pm", "13:00" → 24-hour parts. Anything else is treated as
// an all-day event so a bad time never breaks the calendar link.
export function parseEventTime(value) {
  if (!value) return null;
  const match = String(value).trim().match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm)?$/i);
  if (!match) return null;
  let hours = Number(match[1]);
  const minutes = Number(match[2] || 0);
  const suffix = (match[3] || '').toLowerCase();
  if (suffix === 'pm' && hours < 12) hours += 12;
  if (suffix === 'am' && hours === 12) hours = 0;
  if (hours > 23 || minutes > 59) return null;
  return { hours, minutes };
}

function eventWindow(event) {
  const day = parseISO(event?.date || '');
  if (!isValid(day)) return null;
  const time = parseEventTime(event.time);
  if (!time) {
    const end = new Date(day);
    end.setDate(end.getDate() + 1);
    return { start: day, end, allDay: true };
  }
  const start = new Date(day);
  start.setHours(time.hours, time.minutes, 0, 0);
  const endTime = parseEventTime(event.end_time);
  if (endTime) {
    const end = new Date(start);
    end.setHours(endTime.hours, endTime.minutes, 0, 0);
    if (end <= start) end.setDate(end.getDate() + 1);
    return { start, end, allDay: false };
  }
  return { start, end: addHours(start, 1), allDay: false };
}

export function eventLocation(event) {
  if (event?.is_online) return event.online_link || 'Online event';
  return event?.location || [event?.city, event?.province].filter(Boolean).join(', ') || '';
}

// Short plain description for a calendar entry: the event blurb, who runs it
// and where to register. Kept short so it reads well inside a calendar app.
export function eventDescription(event) {
  const blurb = String(event?.description || '').replace(/\s+/g, ' ').trim();
  const short = blurb.length > 300 ? `${blurb.slice(0, 297)}...` : blurb;
  return [
    short,
    event?.organizer ? `Organizer: ${event.organizer}` : '',
    event?.registration_url ? `Register: ${event.registration_url}` : '',
  ].filter(Boolean).join('\n\n');
}

// One-click Google Calendar template link: title, date, time, place, blurb.
export function googleCalendarUrl(event) {
  const window = eventWindow(event);
  if (!window) return null;
  const stamp = window.allDay
    ? (date) => format(date, 'yyyyMMdd')
    : (date) => format(date, "yyyyMMdd'T'HHmmss");
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: event.title || 'SettleSmart event',
    dates: `${stamp(window.start)}/${stamp(window.end)}`,
    details: eventDescription(event),
    location: eventLocation(event),
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

function escapeIcs(value) {
  return String(value || '')
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

// The same event as a downloadable .ics file, for people not on Google.
export function eventIcs(event) {
  const window = eventWindow(event);
  if (!window) return null;
  const stamp = window.allDay
    ? (date) => `;VALUE=DATE:${format(date, 'yyyyMMdd')}`
    : (date) => `:${format(date, "yyyyMMdd'T'HHmmss")}`;
  const uid = `${String(event.id || event.title || 'event').replace(/[^a-zA-Z0-9]/g, '')}@mysettlesmart.com`;
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//SettleSmart Canada//Events//EN',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${format(new Date(), "yyyyMMdd'T'HHmmss'Z'")}`,
    `DTSTART${stamp(window.start)}`,
    `DTEND${stamp(window.end)}`,
    `SUMMARY:${escapeIcs(event.title || 'SettleSmart event')}`,
    `LOCATION:${escapeIcs(eventLocation(event))}`,
    `DESCRIPTION:${escapeIcs(eventDescription(event))}`,
  ];
  if (event.registration_url) lines.push(`URL:${event.registration_url}`);
  lines.push('END:VEVENT', 'END:VCALENDAR');
  return `${lines.join('\r\n')}\r\n`;
}

export function downloadEventIcs(event) {
  const content = eventIcs(event);
  if (!content) return;
  const name = `${String(event.title || 'settlesmart-event').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'settlesmart-event'}.ics`;
  const blob = new Blob([content], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}