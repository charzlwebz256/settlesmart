import { Bus, BellRing, Flag } from 'lucide-react';
import { cn } from '@/lib/utils';

// The one thing the rider needs to know right now: the bus is coming, the next
// stop is theirs, or this is where they get off.
export default function JourneyAlertBanner({ alert }) {
  if (!alert) return null;
  const Icon = alert.tone === 'arrive' ? Flag : alert.tone === 'warn' ? BellRing : Bus;

  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        'flex items-start gap-2 border-b px-3 py-2',
        alert.tone === 'arrive'
          ? 'border-primary/30 bg-primary/10'
          : alert.tone === 'warn'
            ? 'border-accent/30 bg-accent/10'
            : 'border-border/60 bg-muted/50'
      )}
    >
      <Icon
        className={cn(
          'mt-0.5 h-3.5 w-3.5 flex-shrink-0',
          alert.tone === 'arrive' ? 'text-primary' : alert.tone === 'warn' ? 'text-accent' : 'text-muted-foreground'
        )}
      />
      <span className="min-w-0">
        <span className="block text-[12px] font-bold leading-tight text-foreground">{alert.title}</span>
        {alert.detail && (
          <span className="mt-0.5 block truncate text-[10px] font-semibold text-muted-foreground">{alert.detail}</span>
        )}
      </span>
    </div>
  );
}