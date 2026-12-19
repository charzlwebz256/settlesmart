import { Bus, Footprints, Loader2, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useLanguage } from '@/lib/i18n/LanguageProvider';

// The journey in a row of chips, the way Google Maps shows it: the walks either
// side of the bus, and the route number in between. A chip jumps to its leg.
export default function JourneyDetailHeader({ option, loading, onClose, onChipClick }) {
  const { t } = useLanguage();
  const chips = [];
  (option?.legs || []).forEach((leg, index) => {
    if (leg.kind === 'walk') chips.push({ index, kind: 'walk', leg });
    if (leg.kind === 'board') chips.push({ index, kind: 'bus', leg });
  });

  return (
    <div className="flex items-center gap-1.5 rounded-2xl border border-border/60 bg-card p-1.5">
      <div className="flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto">
        {loading && <Loader2 className="h-3.5 w-3.5 flex-shrink-0 animate-spin text-primary" />}
        {chips.map((chip) =>
          chip.kind === 'walk' ? (
            <button
              key={`w-${chip.index}`}
              type="button"
              onClick={() => onChipClick(chip.index)}
              className="flex flex-shrink-0 items-center gap-1 rounded-full bg-muted px-2.5 py-1 text-[11px] font-semibold text-foreground transition-colors hover:bg-muted/70"
            >
              <Footprints className="h-3 w-3" />
              {t('journey.walkChip', { min: chip.leg.minutes })}
            </button>
          ) : (
            <button
              key={`b-${chip.index}`}
              type="button"
              onClick={() => onChipClick(chip.index)}
              className="flex flex-shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold text-white shadow-sm transition-transform active:scale-95"
              style={{ backgroundColor: chip.leg.route_color || '#1a73e8' }}
            >
              <Bus className="h-3 w-3" />
              {chip.leg.route_short}
            </button>
          )
        )}
        {!chips.length && (
          <span className="px-1 text-[11px] font-semibold text-muted-foreground">—</span>
        )}
      </div>
      <button
        type="button"
        onClick={onClose}
        aria-label={t('journey.close')}
        title={t('journey.close')}
        className={cn(
          'flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full text-muted-foreground',
          'transition-colors hover:bg-muted hover:text-foreground'
        )}
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}