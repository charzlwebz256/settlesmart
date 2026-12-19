import { MapPin } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useLanguage } from '@/lib/i18n/LanguageProvider';
import ConsentNotice from '@/components/consent/ConsentNotice';

// Shown before any geolocation call. Not now leaves the page fully usable with
// a typed city or postal code, and never opens the browser prompt.
export default function LocationConsent({ onAllow, onDecline, className }) {
  const { t } = useLanguage();
  return (
    <ConsentNotice
      icon={MapPin}
      title={t('consent.locationTitle')}
      body={t('consent.locationBody')}
      className={className}
      actions={
        <>
          <Button size="sm" onClick={onAllow} className="rounded-xl">{t('consent.allow')}</Button>
          <Button size="sm" variant="outline" onClick={onDecline} className="rounded-xl">{t('consent.notNow')}</Button>
        </>
      }
    >
      <p className="text-[11px] leading-relaxed text-muted-foreground">{t('consent.declineLocation')}</p>
    </ConsentNotice>
  );
}