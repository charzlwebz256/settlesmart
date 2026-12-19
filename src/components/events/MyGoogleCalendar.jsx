import { Button } from '@/components/ui/button';
import { Calendar, Loader2, RefreshCw, LogOut, Plus, MapPin } from 'lucide-react';
import { cn } from '@/lib/utils';

function fmtMonth(iso) {
  try { return new Date(iso).toLocaleString('en', { month: 'short' }); } catch { return ''; }
}
function fmtDay(iso) {
  try { return new Date(iso).getDate(); } catch { return ''; }
}
function fmtTime(iso) {
  try {
    return new Date(iso).toLocaleString('en', { hour: 'numeric', minute: '2-digit' });
  } catch { return ''; }
}

// The connection panel for the visitor's own Google Calendar. The events it
// loads are also placed on the calendar itself by the Events page.
export default function MyGoogleCalendar({ calendar }) {
  const { loading, connected, events, syncing, error, connect, disconnect, sync } = calendar;

  if (loading) {
    return (
      <div className="flex items-center justify-center py-6">
        <Loader2 className="w-5 h-5 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="bg-card rounded-2xl border border-border/50 p-5 mb-6">
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-heading font-bold text-base flex items-center gap-2">
          <Calendar className="w-4 h-4 text-primary" />
          My Google Calendar
        </h3>
        {connected ? (
          <div className="flex gap-2">
            <Button size="sm" variant="outline" onClick={sync} disabled={syncing} className="rounded-xl gap-1.5">
              <RefreshCw className={cn('w-3.5 h-3.5', syncing && 'animate-spin')} />
              Refresh
            </Button>
            <Button size="sm" variant="ghost" onClick={disconnect} className="rounded-xl gap-1.5 text-muted-foreground">
              <LogOut className="w-3.5 h-3.5" />
              Disconnect
            </Button>
          </div>
        ) : (
          <Button size="sm" onClick={connect} className="rounded-xl gap-1.5 bg-primary hover:bg-primary/90">
            <Plus className="w-3.5 h-3.5" />
            Connect
          </Button>
        )}
      </div>

      {error && <p className="text-xs text-destructive mb-3">{error}</p>}

      {!connected ? (
        <p className="text-sm text-muted-foreground">
          Connect your Google Calendar to see all of your own events on this calendar, in a colour of their own.
        </p>
      ) : events.length === 0 ? (
        <p className="text-sm text-muted-foreground">No upcoming events found in your calendar.</p>
      ) : (
        <>
          <p className="text-xs text-muted-foreground mb-2">
            {events.length} event{events.length !== 1 ? 's' : ''} loaded onto the calendar below.
          </p>
          <div className="space-y-2 max-h-96 overflow-y-auto">
            {events.slice(0, 40).map((ev) => (
              <div key={ev.id} className="flex items-start gap-3 p-3 rounded-xl bg-muted/40">
                <div className="flex-shrink-0 w-11 h-11 rounded-lg bg-indigo-500/10 flex flex-col items-center justify-center">
                  <span className="text-[10px] font-bold text-indigo-600 dark:text-indigo-300 uppercase">{fmtMonth(ev.start)}</span>
                  <span className="text-base font-bold text-indigo-600 dark:text-indigo-300 leading-none">{fmtDay(ev.start)}</span>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate">{ev.title}</p>
                  <p className="text-xs text-muted-foreground">
                    {ev.is_all_day ? 'All day' : `${fmtTime(ev.start)}${ev.end ? ` – ${fmtTime(ev.end)}` : ''}`}
                  </p>
                  {ev.location && (
                    <p className="text-xs text-muted-foreground mt-0.5 flex items-center gap-1 truncate">
                      <MapPin className="w-3 h-3" /> {ev.location}
                    </p>
                  )}
                  {ev.description && (
                    <p className="text-[11px] text-muted-foreground mt-1 max-h-10 overflow-hidden whitespace-pre-line">
                      {ev.description}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
          {events.length > 40 && (
            <p className="text-[11px] text-muted-foreground mt-2">
              Showing the next 40 of {events.length}. Every event is on the calendar below.
            </p>
          )}
        </>
      )}
    </div>
  );
}