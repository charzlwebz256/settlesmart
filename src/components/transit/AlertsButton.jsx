import { AlertTriangle } from 'lucide-react';
import { cn } from '@/lib/utils';

// The small alerts indicator over the map: how many alerts are active, and a tap
// to read them again.
export default function AlertsButton({ count = 0, onClick, className, style }) {
  if (!count) return null;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`Service alerts (${count})`}
      title="Service alerts"
      className={cn(
        'relative flex h-11 w-11 items-center justify-center rounded-full border border-border/60 bg-card/95 text-foreground shadow-lg backdrop-blur transition-transform active:scale-95',
        className
      )}
      style={style}
    >
      <AlertTriangle className="h-4 w-4 text-amber-600" aria-hidden="true" />
      <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-500 px-1 text-[9px] font-bold text-amber-950">
        {count}
      </span>
    </button>
  );
}