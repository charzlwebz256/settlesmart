import { AlertTriangle, X } from 'lucide-react';

// A quiet strip at the top of the planner: the Edmonton feed's own alert for the
// route in view, so nobody boards a bus that is not running without being told.
export default function ServiceAlertBanner({ alert, onDismiss, onOpen }) {
  if (!alert) return null;

  return (
    <div className="flex items-start gap-2 rounded-2xl border border-amber-500/35 bg-amber-500/10 p-2.5">
      <AlertTriangle className="mt-0.5 h-4 w-4 flex-shrink-0 text-amber-600" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        {(alert.routes || []).length > 0 && (
          <p className="flex flex-wrap items-center gap-1">
            {alert.routes.slice(0, 4).map((route) => (
              <span
                key={route.id || route.short}
                className="rounded px-1.5 py-0.5 text-[11px] font-bold"
                style={{
                  backgroundColor: route.color || '#f59e0b',
                  color: route.text_color || '#131720',
                }}
              >
                {route.short}
              </span>
            ))}
          </p>
        )}
        <p className="mt-0.5 text-[12px] font-semibold leading-snug text-amber-950 dark:text-amber-200">
          {alert.header || 'Service alert on your route'}
        </p>
        {alert.description && (
          <p className="line-clamp-2 text-[11px] leading-snug text-muted-foreground">{alert.description}</p>
        )}
        <button
          type="button"
          onClick={onOpen}
          className="mt-0.5 text-[11px] font-semibold text-primary transition-opacity hover:opacity-70"
        >
          All service alerts
        </button>
      </div>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss this service alert"
        className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
      >
        <X className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
    </div>
  );
}