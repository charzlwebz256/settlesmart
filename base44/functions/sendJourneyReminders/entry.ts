import { createClientFromRequest } from 'npm:@base44/sdk@0.8.63';

// A journey reminder is sent once, when its departure is close enough to matter.
const MAX_SENDS = 50;
// Nothing older than this is ever announced: a stale reminder is worse than none.
const STALE_MS = 60 * 60 * 1000;

function clockInEdmonton(date) {
  return date.toLocaleTimeString('en-CA', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: 'America/Edmonton',
  });
}

// Every few minutes: emails each person whose saved journey leaves soon, at the
// warning they chose. Never twice, never for a departure that has already gone.
export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    // Admin-only: this runs as a scheduled task and emails people directly.
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'admin') return Response.json({ error: 'Forbidden' }, { status: 403 });

    const appUrl = req.headers.get('X-Base44-App-Url') || 'https://mysettlesmart.com';
    const now = Date.now();

    const found = await base44.asServiceRole.entities.JourneyReminder.filter({ cancelled: false });
    const reminders = Array.isArray(found) ? found : found?.items || [];

    const due = reminders
      .filter((reminder) => !reminder.sent_at && reminder.depart_at && reminder.created_by_id)
      .filter((reminder) => {
        const departure = new Date(reminder.depart_at).getTime();
        if (Number.isNaN(departure)) return false;
        const warnAt = departure - Math.max(0, Number(reminder.minutes_before) || 0) * 60 * 1000;
        // Only a departure still ahead of us is worth announcing.
        if (departure <= now) return false;
        return warnAt <= now;
      })
      .slice(0, MAX_SENDS);

    if (due.length === 0) {
      return Response.json({ status: 'success', sent: 0, skipped: 'nothing due' });
    }

    const userIds = [...new Set(due.map((reminder) => reminder.created_by_id))];
    const peopleResult = await base44.asServiceRole.entities.User.filter({ id: { $in: userIds } });
    const people = Array.isArray(peopleResult) ? peopleResult : peopleResult?.items || [];
    const byId = new Map(people.map((person) => [person.id, person]));

    const sent = [];
    const failed = [];

    for (const reminder of due) {
      const person = byId.get(reminder.created_by_id);
      if (!person?.email) continue;

      const departure = new Date(reminder.depart_at);
      if (now - departure.getTime() > STALE_MS) continue;

      const minutesLeft = Math.max(1, Math.round((departure.getTime() - now) / 60000));
      const name = reminder.nickname || 'your saved journey';

      const lines = [
        `Hi ${person.full_name || 'there'},`,
        '',
        `${name} leaves in about ${minutesLeft} minute${minutesLeft === 1 ? '' : 's'}.`,
        '',
        `🕒 Departs ${clockInEdmonton(departure)}`,
      ];
      if (reminder.from_name) lines.push(`📍 From ${reminder.from_name}`);
      if (reminder.to_name) lines.push(`🎯 To ${reminder.to_name}`);
      lines.push(
        '',
        `Plan it again: ${appUrl}/transit-map`,
        '',
        '— The SettleSmart Team'
      );

      try {
        await base44.asServiceRole.integrations.Core.SendEmail({
          to: person.email,
          subject: `${name} leaves in ${minutesLeft} min`,
          body: lines.join('\n'),
          from_name: 'SettleSmart Canada',
          category: 'transactional',
        });
        // Recorded only after the send, so a failure is picked up on the next run.
        await base44.asServiceRole.entities.JourneyReminder.update(reminder.id, {
          sent_at: new Date().toISOString(),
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