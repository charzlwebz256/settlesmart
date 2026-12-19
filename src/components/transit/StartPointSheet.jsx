import { useState } from 'react';
import { Loader2, Search } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import SuggestionList from '@/components/transit/SuggestionList';
import usePlaceSuggestions from '@/hooks/usePlaceSuggestions';
import { suggestionKeyDown } from '@/lib/suggestionKeys';

// Picking the journey start: the same matches as the To field, so stops, street
// names and addresses all come back. The device is never asked where it is.
export default function StartPointSheet({ open, onClose, onPick, city, province }) {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(-1);
  const [closed, setClosed] = useState(false);
  const { suggestions, searching } = usePlaceSuggestions({ query, city, province, enabled: open });
  const items = closed ? [] : suggestions;

  const pick = (place) => {
    setClosed(true);
    setActiveIndex(-1);
    onPick(place);
  };

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!next) onClose(); }}>
      <DialogContent className="max-w-md rounded-2xl">
        <DialogHeader>
          <DialogTitle className="font-heading text-base">Where do your journeys start?</DialogTitle>
        </DialogHeader>
        <p className="text-[11px] leading-relaxed text-muted-foreground">
          Saved once and kept, so every journey starts from the same place. It only changes when you change it here.
        </p>
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <input
            autoFocus
            value={query}
            onChange={(event) => {
              setClosed(false);
              setActiveIndex(-1);
              setQuery(event.target.value);
            }}
            onKeyDown={(event) =>
              suggestionKeyDown(event, {
                items,
                activeIndex,
                onActive: setActiveIndex,
                onPick: pick,
                onClose: () => setClosed(true),
              })
            }
            onBlur={() => setClosed(true)}
            aria-autocomplete="list"
            aria-expanded={items.length > 0}
            placeholder="Search a stop or an address"
            className="w-full rounded-lg border border-border/60 bg-background py-2 pl-9 pr-9 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
          />
          {searching && (
            <Loader2 className="absolute right-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 animate-spin text-muted-foreground" />
          )}
          <SuggestionList
            items={items}
            activeIndex={activeIndex}
            onPick={pick}
            onHover={setActiveIndex}
          />
        </div>
        {!searching && !items.length && query.trim().length >= 2 && (
          <p className="text-[11px] text-muted-foreground">
            No match yet. Try a street name, a stop or a landmark.
          </p>
        )}
      </DialogContent>
    </Dialog>
  );
}