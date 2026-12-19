import { ExternalLink, Radio } from 'lucide-react';
import { useLanguage } from '@/lib/i18n/LanguageProvider';

const PORTAL_URL = 'https://data.edmonton.ca/';

// The credit line above the transit map: the open-data source and the time of the
// last update, or one quiet line when the feed is unavailable. Active alerts are
// shown in their own dialog, so nothing here competes with the map.
export default function EtsLiveStrip({ fetchedAt, unavailable }) {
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
    <div className="px-4 pt-2">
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