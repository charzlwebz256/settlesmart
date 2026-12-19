import { createClientFromRequest } from 'npm:@base44/sdk@0.8.63';

// A saved event is reminded once, when it starts within the next 24 hours.
const WINDOW_MS = 24 * 60 * 60 * 1000;
const MAX_SENDS = 100;

function startOf(dateStr, timeStr) {
  if (!dateStr) return null;
  const day = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(dateStr));
  if (!day) return null;
  let hours = 9;
  let minutes = 0;
  const time = /(\d{1,2}):(\d{2})\s*([ap]m)?/i.exec(String(timeStr || ''));
  if (time) {
    hours = Number(time[1]);
    minutes = Number(time[2]);
    const suffix = (time[3] || '').toLowerCase();
    if (suffix === 'pm' && hours < 12) hours += 12;
    if (suffix === 'am' && hours === 12) hours = 0;
  }
  return new Date(Date.UTC(Number(day[1]), Number(day[2]) - 1, Number(day[3]), hours, minutes));
}

function googleCalendarUrl(saved) {
  const start = startOf(saved.event_date, saved.event_time);
  if (!start) return '';
  const end = new Date(start.getTime() + 60 * 60 * 1000);
  const stamp = (date) => date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: saved.event_title || 'Community event',
    dates: `${stamp(start)}/${stamp(end)}`,
    details: 'Saved in SettleSmart',
    location: saved.location || '',
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

function prettyDate(dateStr) {
  const start = startOf(dateStr, '');
  if (!start) return dateStr || '';
  return start.toLocaleDateString('en-CA', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

// Daily: emails each person a reminder for a saved event starting in the next
// 24 hours. Never twice for the same save, never for a past event, never to
// someone who has removed the save.
export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    // Admin-only: this runs as a scheduled task and emails people directly.
    const user = await base44.auth.me();
    if (!user || user.role !== 'admin') {
      return Response.json({ error: 'Unauthorized' }, { status: 403 });
    }

    const appUrl = req.headers.get('X-Base44-App-Url') || 'https://mysettlesmart.com';
    const now = Date.now();
    const savedResult = await base44.asServiceRole.entities.SavedEvent.filter({ notify: true });
    const savedEvents = Array.isArray(savedResult) ? savedResult : savedResult?.items || [];

    const due = savedEvents
      .filter((saved) => saved.event_id && !saved.reminder_sent_at && saved.created_by_id)
      .filter((saved) => {
        const start = startOf(saved.event_date, saved.event_time);
        if (!start) return false;
        const delta = start.getTime() - now;
        // Not yet started, and within the next 24 hours.
        return delta >= 0 && delta <= WINDOW_MS;
      })
      .slice(0, MAX_SENDS);

    if (due.length === 0) {
      return Response.json({ status: 'success', sent: 0, skipped: 'nothing due' });
    }

    const userIds = [...new Set(due.map((saved) => saved.created_by_id))];

    // Only people who accepted reminder emails get one. A decline, or no answer
    // at all, means nothing of this kind is ever sent.
    const grantsResult = await base44.asServiceRole.entities.ConsentLog.filter({
      consent_type: 'event_reminder',
      status: 'accepted',
    });
    const grants = Array.isArray(grantsResult) ? grantsResult : grantsResult?.items || [];
    const allowed = new Set(grants.map((grant) => grant.created_by_id));

    const peopleResult = await base44.asServiceRole.entities.User.filter({ id: { $in: userIds } });
    const people = Array.isArray(peopleResult) ? peopleResult : peopleResult?.items || [];
    const byId = new Map(people.map((person) => [person.id, person]));

    const sent = [];
    const failed = [];

    for (const saved of due) {
      if (!allowed.has(saved.created_by_id)) continue;
      const person = byId.get(saved.created_by_id);
      if (!person?.email) continue;

      const lines = [
        `Hi ${person.full_name || 'there'},`,
        '',
        'This is your reminder for an event you saved in SettleSmart:',
        '',
        `📌 ${saved.event_title || 'Community event'}`,
        `📅 ${prettyDate(saved.event_date)}`,
      ];
      if (saved.event_time) lines.push(`🕒 ${saved.event_time}`);
      if (saved.location) lines.push(`📍 ${saved.location}`);

      const calendarUrl = googleCalendarUrl(saved);
      if (calendarUrl) lines.push('', `Add it to Google Calendar: ${calendarUrl}`);

      lines.push(
        '',
        `Stop these reminders for this event: ${appUrl}/reminders/stop?id=${saved.id}`,
        '',
        `See all events: ${appUrl}/events`,
        '',
        '— The SettleSmart Team'
      );

      try {
        await base44.asServiceRole.integrations.Core.SendEmail({
          to: person.email,
          subject: `Tomorrow: ${saved.event_title || 'your saved event'}`,
          body: lines.join('\n'),
          category: 'transactional',
        });
        // Recorded only after the send, so a failure is retried tomorrow.
        await base44.asServiceRole.entities.SavedEvent.update(saved.id, {
          reminder_sent_at: new Date().toISOString(),
        });
        sent.push(person.email);
      } catch (err) {
        failed.push({ email: person.email, error: err.message });
      }
    }

    return Response.json({ status: 'success', sent: sent.length, failed });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}