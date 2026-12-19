import { useEffect, useState } from 'react';
import { Loader2, MapPin, Search } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { base44 } from '@/api/base44Client';

// Picking the journey start: a search of real addresses, and nothing else. The
// device is never asked where it is.
export default function StartPointSheet({ open, onClose, onPick, city, province }) {
  const [query, setQuery] = useState('');
  const [places, setPlaces] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) return undefined;
    const text = query.trim();
    if (text.length < 3) {
      setPlaces([]);
      return undefined;
    }
    let alive = true;
    setLoading(true);
    const timer = setTimeout(async () => {
      try {
        const { data } = await base44.functions.invoke('localAreaInfo', {
          action: 'place_lookup',
          query: text,
          city,
          province,
        });
        if (alive) setPlaces(data?.places || []);
      } catch (_error) {
        if (alive) setPlaces([]);
      } finally {
        if (alive) setLoading(false);
      }
    }, 350);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [query, open, city, province]);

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
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search a street address"
            className="w-full rounded-lg border border-border/60 bg-background py-2 pl-9 pr-9 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
          />
          {loading && (
            <Loader2 className="absolute right-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 animate-spin text-muted-foreground" />
          )}
        </div>
        <ul className="max-h-64 space-y-1 overflow-y-auto">
          {places.map((place, index) => (
            <li key={`${place.lat},${place.lng},${index}`}>
              <button
                type="button"
                onClick={() => onPick(place)}
                className="flex w-full items-start gap-2 rounded-lg px-2 py-2 text-left transition-colors hover:bg-muted"
              >
                <MapPin className="mt-0.5 h-3.5 w-3.5 flex-shrink-0 text-primary" />
                <span className="min-w-0">
                  <span className="block truncate text-[13px] font-semibold text-foreground">{place.name}</span>
                  <span className="block truncate text-[11px] text-muted-foreground">{place.address}</span>
                </span>
              </button>
            </li>
          ))}
          {!loading && query.trim().length >= 3 && places.length === 0 && (
            <li className="px-2 py-3 text-[11px] text-muted-foreground">
              No address matched. Try a street number and name.
            </li>
          )}
        </ul>
      </DialogContent>
    </Dialog>
  );
}