import { useEffect, useRef } from 'react';
import { Bus, Check } from 'lucide-react';
import { cn } from '@/lib/utils';

// Every stop between boarding and alighting, on one vertical line: passed stops
// dimmed with a tick, the stop the bus is at carrying the bus marker, and the
// rest still to come. The list keeps the current stop in view while following.
export default function JourneyStopList({ stops, activeIndex, live, following }) {
  const boxRef = useRef(null);
  const activeRef = useRef(null);

  useEffect(() => {
    if (!following || !live || activeIndex < 0) return;
    const box = boxRef.current;
    const row = activeRef.current;
    if (!box || !row) return;
    const target = row.offsetTop - box.clientHeight / 2 + row.clientHeight / 2;
    box.scrollTo({ top: Math.max(0, target), behavior: 'smooth' });
  }, [activeIndex, following, live]);

  return (
    <ol ref={boxRef} className="max-h-64 overflow-y-auto pr-1" aria-label="Stops on this ride">
      {(stops || []).map((stop, index) => {
        const passed = live && index < activeIndex;
        const current = live && index === activeIndex;
        return (
          <li
            key={`${stop.id}-${index}`}
            ref={current ? activeRef : null}
            className="relative flex items-center gap-2 py-1 pl-5"
          >
            <span
              className={cn(
                'absolute left-[7px] top-0 h-full w-0.5',
                passed ? 'bg-muted-foreground/30' : 'bg-border'
              )}
              aria-hidden="true"
            />
            <span className="absolute left-0 flex h-4 w-4 items-center justify-center">
              {current ? (
                <span className="flex h-4 w-4 items-center justify-center rounded-full bg-primary text-primary-foreground">
                  <Bus className="h-2.5 w-2.5" />
                </span>
              ) : passed ? (
                <Check className="h-3 w-3 text-muted-foreground" />
              ) : (
                <span className="h-2 w-2 rounded-full border-2 border-muted-foreground/50 bg-card" />
              )}
            </span>
            <span
              className={cn(
                'truncate text-[11px]',
                passed ? 'text-muted-foreground' : current ? 'font-bold text-foreground' : 'text-foreground'
              )}
            >
              {stop.name}
            </span>
          </li>
        );
      })}
    </ol>
  );
}