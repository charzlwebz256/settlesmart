import { Bell, X } from 'lucide-react';
import { useEffect } from 'react';

// The one thing the rider needs to know while following a journey, on the map
// where they are already looking.
export default function JourneyAlert({ alert, onDismiss }) {
  const kind = alert?.kind || null;

  // A short buzz with the alert, on a phone that supports it.
  useEffect(() => {
    if (!kind) return;
    window.base44NativeBridge?.haptics?.notification('warning');
  }, [kind]);

  if (!alert) return null;

  return (
    <div
      className="absolute inset-x-3 z-30 mx-auto max-w-sm"
      style={{ bottom: 'calc(8.75rem + env(safe-area-inset-bottom))' }}
      role="status"
      aria-live="polite"
    >
      <div className="flex items-start gap-2 rounded-xl border border-primary/40 bg-card/95 p-2.5 shadow-xl backdrop-blur">
        <Bell className="mt-0.5 h-4 w-4 flex-shrink-0 text-primary" />
        <div className="min-w-0 flex-1">
          <p className="text-[12px] font-bold leading-tight text-foreground">{alert.title}</p>
          <p className="truncate text-[11px] text-muted-foreground">{alert.detail}</p>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss alert"
          className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}