import { useState } from 'react';
import { Accessibility, ChevronDown, Users } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useLanguage } from '@/lib/i18n/LanguageProvider';

// What the data can actually say about the bus. Accessibility comes from the
// schedule index, crowding only from the live feed's own occupancy field, and
// anything the city does not publish is said to be unreported.
export default function JourneyOnboardInfo({ leg, vehicle }) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const accessible = leg?.wheelchair_accessible;
  const crowding = vehicle?.occupancy_status || null;

  return (
    <div className="border-t border-border/50">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-2 px-2.5 py-2 text-left"
      >
        <span className="text-[11px] font-semibold text-foreground">{t('journey.onboard')}</span>
        <ChevronDown
          className={cn('h-3 w-3 flex-shrink-0 text-muted-foreground transition-transform', open && 'rotate-180')}
        />
      </button>
      {open && (
        <div className="space-y-1.5 px-2.5 pb-2.5">
          <p className="flex items-center gap-1.5 text-[11px]">
            <Accessibility className="h-3 w-3 flex-shrink-0 text-muted-foreground" />
            <span
              className={cn(
                'rounded px-1.5 py-0.5 font-semibold',
                accessible === 1 ? 'bg-primary/15 text-primary' : 'bg-muted text-muted-foreground'
              )}
            >
              {accessible === 1
                ? t('journey.accessible')
                : accessible === 2
                  ? t('journey.notAccessible')
                  : t('journey.accessUnknown')}
            </span>
          </p>
          <p className="flex items-center gap-1.5 text-[11px]">
            <Users className="h-3 w-3 flex-shrink-0 text-muted-foreground" />
            {crowding ? (
              <span className="rounded bg-primary/15 px-1.5 py-0.5 font-semibold text-primary">
                {t(`journey.crowding.${crowding}`)}
              </span>
            ) : (
              <span className="text-muted-foreground">{t('journey.crowding.none')}</span>
            )}
          </p>
        </div>
      )}
    </div>
  );
}