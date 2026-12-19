import { useState } from 'react';
import { ChevronDown, Footprints } from 'lucide-react';
import { cn } from '@/lib/utils';
import { formatDistance } from '@/lib/journeyLive';
import { walkDirections } from '@/lib/walkDirections';
import { useLanguage } from '@/lib/i18n/LanguageProvider';

// One walk leg: how long it takes, how far it is, and, opened, the short
// directions built from the street names in the schedule index.
export default function JourneyWalkRow({ leg, fromPoint, toPoint, rowRef }) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const distance = formatDistance(leg.metres);
  const steps = walkDirections(leg, fromPoint, toPoint, t);

  return (
    <div ref={rowRef} className="rounded-xl border border-border/50 bg-background/60">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        className="flex w-full items-center gap-2 p-2.5 text-left"
      >
        <span className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
          <Footprints className="h-3.5 w-3.5" />
        </span>
        <span className="min-w-0 flex-1 text-[13px] font-semibold text-foreground">
          {t('journey.walkRow', { min: leg.minutes, dist: distance })}
        </span>
        <ChevronDown
          className={cn('h-3.5 w-3.5 flex-shrink-0 text-muted-foreground transition-transform', open && 'rotate-180')}
        />
      </button>
      {open && steps.length > 0 && (
        <ol className="space-y-1 border-t border-border/50 px-3 py-2">
          {steps.map((step, index) => (
            <li key={`${step}-${index}`} className="flex items-start gap-2 text-[11px] leading-snug text-muted-foreground">
              <span className="mt-1.5 h-1 w-1 flex-shrink-0 rounded-full bg-muted-foreground/50" aria-hidden="true" />
              <span>{step}</span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}