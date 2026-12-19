import { Button } from '@/components/ui/button';
import { useLanguage } from '@/lib/i18n/LanguageProvider';

// The journey in one line, always in reach: Start in follow mode, Save, and the
// total time with the arrival pinned to the bottom right.
export default function JourneyBottomBar({ option, started, saved, onStart, onSave }) {
  const { t } = useLanguage();
  if (!option) return null;

  return (
    <div className="fixed inset-x-0 bottom-[calc(3.75rem+env(safe-area-inset-bottom))] z-40 border-t border-border/60 bg-card/95 px-3 py-2 shadow-[0_-8px_24px_-18px_rgba(0,0,0,0.5)] backdrop-blur md:bottom-0">
      <div className="mx-auto flex max-w-5xl items-center gap-2">
        <Button size="sm" onClick={onStart} className="rounded-xl" disabled={started}>
          {started ? t('journey.following') : t('journey.start')}
        </Button>
        <Button size="sm" variant="outline" onClick={onSave} className="rounded-xl">
          {saved ? t('common.saved') : t('common.save')}
        </Button>
        <div className="ml-auto text-right">
          <p className="font-heading text-sm font-bold leading-tight text-foreground">
            {t('journey.total', { min: option.total_minutes, time: option.arrive_at })}
          </p>
          <p className="truncate text-[10px] text-muted-foreground">
            {t('journey.leave', { time: option.depart_at })}
            {option.wait_minutes > 0 ? ` · ${t('journey.wait', { min: option.wait_minutes })}` : ''}
          </p>
        </div>
      </div>
    </div>
  );
}