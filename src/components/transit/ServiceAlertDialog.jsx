import { AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';

// The city's own service alerts, in one dialog: every active alert stacked, the
// routes each one affects, and one way out.
export default function ServiceAlertDialog({ open, alerts = [], onClose, onRouteSelect }) {
  const count = alerts.length;

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose?.()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 font-heading text-base font-bold">
            <AlertTriangle className="h-4 w-4 flex-shrink-0 text-amber-600" aria-hidden="true" />
            {count > 1 ? `Service alerts (${count})` : 'Service alert'}
          </DialogTitle>
          <DialogDescription className="text-[11px] text-muted-foreground">
            From the City of Edmonton transit feed.
          </DialogDescription>
        </DialogHeader>

        <div className="max-h-[55dvh] space-y-3 overflow-y-auto pr-1">
          {alerts.map((alert, index) => (
            <article key={alert.id || index} className="space-y-1.5">
              {(alert.routes || []).length > 0 && (
                <div className="flex flex-wrap items-center gap-1">
                  {alert.routes.map((route) => (
                    <button
                      key={route.id}
                      type="button"
                      onClick={() => onRouteSelect?.(route.id)}
                      title={`Draw route ${route.short} on the map`}
                      className="rounded-md bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-800 transition-colors hover:bg-amber-500/25 dark:text-amber-300"
                    >
                      {route.short}
                    </button>
                  ))}
                  {alert.effect && (
                    <span className="rounded-md bg-muted px-1.5 py-0.5 text-[10px] font-semibold uppercase text-muted-foreground">
                      {alert.effect.replace(/_/g, ' ')}
                    </span>
                  )}
                </div>
              )}
              {alert.header && (
                <p className="text-[13px] font-semibold leading-snug text-foreground">{alert.header}</p>
              )}
              {alert.description && (
                <p className="text-[12px] leading-snug text-muted-foreground">{alert.description}</p>
              )}
              {index < count - 1 && <div className="pt-1"><div className="h-px bg-border" /></div>}
            </article>
          ))}
        </div>

        <Button type="button" onClick={onClose} className="w-full">
          Got it
        </Button>
      </DialogContent>
    </Dialog>
  );
}