import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { BellOff, CheckCircle2, Loader2, AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';

// One click from the reminder email: turns the event's reminder off for good.
export default function RemindersStop() {
  const [state, setState] = useState('working');

  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get('id');
    if (!id) {
      setState('missing');
      return;
    }
    (async () => {
      try {
        const res = await base44.functions.invoke('stopEventReminders', { id });
        setState(res?.data?.ok ? 'done' : 'missing');
      } catch (_e) {
        setState('error');
      }
    })();
  }, []);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 py-10">
      <div className="w-full max-w-md rounded-2xl border border-border bg-card p-6 text-center shadow-sm">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10">
          {state === 'working' ? (
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
          ) : state === 'done' ? (
            <CheckCircle2 className="h-6 w-6 text-primary" />
          ) : state === 'error' ? (
            <AlertCircle className="h-6 w-6 text-destructive" />
          ) : (
            <BellOff className="h-6 w-6 text-primary" />
          )}
        </div>

        <h1 className="font-heading text-lg font-bold">
          {state === 'done' ? 'Reminders stopped' : state === 'working' ? 'Updating your reminders' : 'Reminder link'}
        </h1>

        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          {state === 'done'
            ? 'You will not get another reminder for this event. You can save it again any time from the events page.'
            : state === 'working'
              ? 'One moment while we turn this reminder off.'
              : state === 'error'
                ? 'We could not update this reminder just now. Please try the link again in a moment.'
                : 'This link is incomplete, so nothing was changed. You can manage reminders from the events page.'}
        </p>

        <Link to="/events" className="mt-5 block">
          <Button variant="outline" className="w-full rounded-xl">Open events</Button>
        </Link>
      </div>
    </div>
  );
}