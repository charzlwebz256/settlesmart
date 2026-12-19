import { Bus, MapPin } from 'lucide-react';
import { cn } from '@/lib/utils';

// The matches under a search field: name on top, the city or street underneath,
// and the city on a small chip. The highlighted row follows the arrow keys.
export default function SuggestionList({ items, activeIndex, onPick, onHover }) {
  if (!items.length) return null;

  return (
    <ul
      role="listbox"
      className="absolute inset-x-0 top-full z-[1100] mt-1 max-h-64 overflow-y-auto rounded-lg border border-border/50 bg-card shadow-lg"
    >
      {items.map((place, index) => (
        <li
          key={`${place.kind}-${place.id || place.lat}-${index}`}
          role="option"
          aria-selected={index === activeIndex}
        >
          <button
            type="button"
            // Keeping focus in the field lets the click land before the list closes.
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => onPick(place)}
            onMouseEnter={() => onHover?.(index)}
            className={cn(
              'flex w-full items-center gap-2 border-b border-border/30 px-3 py-2 text-left last:border-0',
              index === activeIndex ? 'bg-muted' : 'hover:bg-muted'
            )}
          >
            {place.kind === 'stop' ? (
              <Bus className="h-3.5 w-3.5 flex-shrink-0 text-primary" />
            ) : (
              <MapPin className="h-3.5 w-3.5 flex-shrink-0 text-accent" />
            )}
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[13px] font-semibold text-foreground">{place.name}</span>
              <span className="block truncate text-[11px] text-muted-foreground">
                {place.detail || place.address}
              </span>
            </span>
            {place.city && (
              <span className="flex-shrink-0 rounded-full bg-muted px-2 py-0.5 text-[10px] font-semibold text-muted-foreground">
                {place.city}
              </span>
            )}
          </button>
        </li>
      ))}
    </ul>
  );
}