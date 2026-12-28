import { useEffect, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Bell, CheckCircle2, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

const CHOICES = [5, 10, 15, 30, 60];

function clockOf(date) {
  if (!date) return '';
  return date.toLocaleTimeString('en-CA', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: 'America/Edmonton',
  });
}

// A reminder before the bus leaves. It only ever schedules a real, future
// departure: when the bus is already due the person is told so, and nothing stale
// is ever queued.
export default function JourneyReminderDialog({ open, onOpenChange, journey, onReplan }) {
  const [minutes, setMinutes] = useState(15);
  const [state, setState] = useState('idle');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setState('idle');
    setError('');
    setMinutes(15);
  }, [open, journey?.id]);

  const departure = journey?.depart_at_iso ? new Date(journey.depart_at_iso) : null;
  const minutesToLeave = departure && !Number.isNaN(departure.getTime())
    ? Math.round((departure.getTime() - Date.now()) / 60000)
    : null;
  const gone = minutesToLeave !== null && minutesToLeave <= 0;
  const tooSoon = minutesToLeave !== null && !gone && minutesToLeave <= minutes;

  const save = async () => {
    if (!departure || gone || tooSoon) return;
    setState('saving');
    setError('');
    try {
      const signedIn = await base44.auth.isAuthenticated();
      if (!signedIn) {
        setState('idle');
        setError('Sign in first, so the reminder has an address to go to.');
        return;
      }
      await base44.entities.JourneyReminder.create({
        nickname: journey.nickname,
        from_name: journey.from?.name || '',
        to_name: journey.to?.name || '',
        depart_at: departure.toISOString(),
        minutes_before: minutes,
        cancelled: false,
      });
      setState('done');
    } catch (err) {
      setState('idle');
      setError(err?.message || 'The reminder could not be saved.');
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm rounded-2xl">
        <DialogHeader>
          <DialogTitle className="font-heading text-base leading-snug">
            Remind me · {journey?.nickname || 'this journey'}
          </DialogTitle>
          <DialogDescription className="text-xs leading-relaxed">
            {departure
              ? `This journey leaves at ${clockOf(departure)}. The reminder is emailed to your account before then.`
              : 'This saved journey has no departure time yet. Plan it again and set the reminder from there.'}
          </DialogDescription>
        </DialogHeader>

        {state === 'done' ? (
          <div className="space-y-3">
            <div className="flex items-start gap-2.5 rounded-xl border border-primary/25 bg-primary/5 p-3">
              <CheckCircle2 className="mt-0.5 h-4 w-4 flex-shrink-0 text-primary" aria-hidden="true" />
              <p className="text-xs leading-relaxed text-muted-foreground">
                Set. You will get an email {minutes} minutes before the {clockOf(departure)} departure.
              </p>
            </div>
            <Button className="w-full rounded-xl" onClick={() => onOpenChange(false)}>
              Done
            </Button>
          </div>
        ) : (
          <div className="space-y-3">
            <fieldset>
              <legend className="mb-1.5 text-[11px] font-semibold text-muted-foreground">
                How early?
              </legend>
              <div className="flex flex-wrap gap-1.5">
                {CHOICES.map((choice) => (
                  <button
                    key={choice}
                    type="button"
                    onClick={() => setMinutes(choice)}
                    aria-pressed={minutes === choice}
                    className={cn(
                      'min-h-[36px] rounded-xl border px-3 text-[12px] font-semibold transition-colors',
                      minutes === choice
                        ? 'border-primary bg-primary/10 text-primary'
                        : 'border-border/60 text-foreground hover:bg-muted'
                    )}
                  >
                    {choice} min
                  </button>
                ))}
              </div>
            </fieldset>

            {gone && (
              <p className="text-[11px] font-medium leading-relaxed text-amber-950 dark:text-amber-200">
                That departure has already gone, so no reminder is set. Plan the next bus and set one
                from there.
              </p>
            )}
            {tooSoon && (
              <p className="text-[11px] font-medium leading-relaxed text-amber-950 dark:text-amber-200">
                The bus leaves in {minutesToLeave} minute{minutesToLeave === 1 ? '' : 's'}, so a{' '}
                {minutes}-minute reminder would already be late. Choose a shorter warning, or plan a
                later bus.
              </p>
            )}
            {error && <p className="text-[11px] font-medium text-destructive">{error}</p>}

            <div className="flex flex-wrap justify-end gap-2 pt-1">
              {onReplan && (gone || tooSoon) && (
                <Button
                  type="button"
                  variant="outline"
                  className="rounded-xl"
                  onClick={() => {
                    onOpenChange(false);
                    onReplan();
                  }}
                >
                  Plan the next bus
                </Button>
              )}
              <Button type="button" variant="ghost" className="rounded-xl" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button
                type="button"
                className="gap-1.5 rounded-xl"
                onClick={save}
                disabled={!departure || gone || tooSoon || state === 'saving'}
              >
                {state === 'saving' ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Bell className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                Set reminder
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}