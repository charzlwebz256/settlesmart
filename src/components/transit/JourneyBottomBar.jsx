import { Button } from '@/components/ui/button';

// The journey in one line, always in reach: how long it takes, when it lands,
// and the two things a rider does with it.
export default function JourneyBottomBar({ option, started, saved, onStart, onSave }) {
  if (!option) return null;

  return (
    <div className="fixed inset-x-0 bottom-[calc(3.75rem+env(safe-area-inset-bottom))] z-40 border-t border-border/60 bg-card/95 px-3 py-2 shadow-[0_-8px_24px_-18px_rgba(0,0,0,0.5)] backdrop-blur md:bottom-0">
      <div className="mx-auto flex max-w-5xl items-center gap-2">
        <div className="min-w-0 flex-1">
          <p className="font-heading text-sm font-bold leading-tight text-foreground">
            {option.total_minutes} min
            <span className="ml-1.5 font-body text-[11px] font-semibold text-muted-foreground">
              · Arrive {option.arrive_at}
            </span>
          </p>
          <p className="truncate text-[10px] text-muted-foreground">
            Leave {option.depart_at}
            {option.wait_minutes > 0 ? ` · ${option.wait_minutes} min wait` : ''}
            {started ? ' · journey started' : ''}
          </p>
        </div>
        <Button size="sm" variant="outline" onClick={onSave} className="rounded-xl">
          {saved ? 'Saved' : 'Save'}
        </Button>
        <Button size="sm" onClick={onStart} className="rounded-xl" disabled={started}>
          {started ? 'Started' : 'Start'}
        </Button>
      </div>
    </div>
  );
}