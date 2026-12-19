import { AlertTriangle, ExternalLink, Radio } from 'lucide-react';
import { useLanguage } from '@/lib/i18n/LanguageProvider';

const PORTAL_URL = 'https://data.edmonton.ca/';

// The strip above the transit map: active service alerts as supplied by the city,
// with each route number as a chip that draws that route, the open-data credit
// with the time of the last update, or one quiet line when the feed is
// unavailable. Nothing here spins or shows an error.
export default function EtsLiveStrip({ alerts = [], fetchedAt, unavailable, onRouteSelect, selectedRoute }) {
  const { t } = useLanguage();

  if (unavailable) {
    return (
      <p className="px-4 pt-2 text-[11px] leading-snug text-muted-foreground">{t('transitLive.unavailable')}</p>
    );
  }

  const time = fetchedAt
    ? new Date(fetchedAt).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })
    : '';

  return (
    <div className="space-y-2 px-4 pt-2">
      {alerts.length > 0 && (
        <section
          aria-label={t('transitLive.alerts')}
          className="rounded-xl border border-amber-400/70 bg-amber-50 px-3 py-2 text-amber-950 dark:bg-amber-100"
        >
          <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide">
            <AlertTriangle aria-hidden="true" className="h-3.5 w-3.5" />
            {t('transitLive.alerts')}
          </p>
          <ul className="mt-1.5 max-h-44 space-y-2 overflow-y-auto pr-1">
            {alerts.map((alert, index) => (
              <li key={alert.id || index} className="text-[11px] leading-snug">
                <div className="flex flex-wrap items-center gap-1">
                  {(alert.routes || []).map((route) => {
                    const active = selectedRoute === route.id;
                    return (
                      <button
                        key={route.id}
                        type="button"
                        onClick={() => onRouteSelect?.(route.id)}
                        aria-pressed={active}
                        title={t('transitLive.showRoute', { route: route.short })}
                        className={
                          active
                            ? 'rounded-md bg-amber-950 px-1.5 py-0.5 text-[10px] font-bold text-amber-50'
                            : 'rounded-md bg-amber-950/10 px-1.5 py-0.5 text-[10px] font-bold hover:bg-amber-950/20'
                        }
                      >
                        {route.short}
                      </button>
                    );
                  })}
                  {alert.effect && (
                    <span className="rounded-md bg-amber-950/10 px-1.5 py-0.5 text-[10px] font-semibold uppercase">
                      {t(`transitLive.effect.${alert.effect}`)}
                    </span>
                  )}
                </div>
                {alert.header && <p className="mt-1 font-semibold">{alert.header}</p>}
                {alert.description && <p className="text-amber-950/85">{alert.description}</p>}
              </li>
            ))}
          </ul>
        </section>
      )}

      <p className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-muted-foreground">
        <Radio aria-hidden="true" className="h-3 w-3 text-primary" />
        <span>{t('transitLive.source')}</span>
        {time && <span aria-hidden="true">·</span>}
        {time && <span>{t('transitLive.updated', { time })}</span>}
        <a
          href={PORTAL_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-0.5 font-semibold text-primary hover:underline"
        >
          {t('transitLive.sourceLink')}
          <ExternalLink aria-hidden="true" className="h-2.5 w-2.5" />
        </a>
      </p>
    </div>
  );
}