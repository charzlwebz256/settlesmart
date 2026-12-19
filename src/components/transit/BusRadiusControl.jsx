import { BUS_RADII } from '@/hooks/useNearbyBuses';
import { useLanguage } from '@/lib/i18n/LanguageProvider';
import { cn } from '@/lib/utils';

// How far around the rider the live buses are shown, and how many there are.
export default function BusRadiusControl({ value, onChange, count, widened, shownRadius, className, style }) {
  const { t } = useLanguage();
  const label = BUS_RADII.find((radius) => radius.metres === shownRadius)?.label || '1 km';

  const countText =
    count === 0
      ? t('nearby.countNone', { r: label })
      : count === 1
        ? t('nearby.countOne', { r: label })
        : t('nearby.count', { n: count, r: label });

  return (
    <div
      className={cn(
        'rounded-xl border border-border/60 bg-card/95 shadow-lg backdrop-blur',
        className
      )}
      style={style}
    >
      <div className="flex items-center gap-1 p-1" role="group" aria-label={t('nearby.radius')}>
        {BUS_RADII.map((radius) => (
          <button
            key={radius.metres}
            type="button"
            onClick={() => onChange(radius.metres)}
            aria-pressed={value === radius.metres}
            className={cn(
              'min-h-[34px] rounded-lg px-2 text-[11px] font-bold transition-colors',
              value === radius.metres
                ? 'bg-primary text-primary-foreground'
                : 'text-muted-foreground hover:bg-muted hover:text-foreground'
            )}
          >
            {radius.label}
          </button>
        ))}
      </div>
      <p className="px-2 pb-1.5 text-[10px] font-semibold leading-tight text-muted-foreground">{countText}</p>
      {widened && (
        <p className="px-2 pb-1.5 text-[10px] leading-tight text-muted-foreground">{t('nearby.widened')}</p>
      )}
    </div>
  );
}