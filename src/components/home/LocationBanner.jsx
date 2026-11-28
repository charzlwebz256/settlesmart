import { useState } from 'react';
import { MapPin, Loader2 } from 'lucide-react';
import LocationPicker from '@/components/location/LocationPicker';

// Canada is the only country this directory covers, so the visitor always picks
// their own province and city (or types a postal code). Nothing is detected.
export default function LocationBanner({ city, province, isDetecting }) {
  const [changing, setChanging] = useState(false);
  const hasLocation = Boolean(city || province);

  if (!isDetecting && !hasLocation && !changing) {
    // No location yet: the picker is the banner.
    return (
      <div className="max-w-7xl mx-auto px-4 pt-4 pb-2">
        <div className="bg-card border border-primary/20 rounded-2xl px-4 py-4">
          <div className="flex items-center gap-2 text-sm font-semibold mb-3">
            <MapPin className="w-4 h-4 text-primary flex-shrink-0" />
            Where in Canada are you settling?
          </div>
          <LocationPicker />
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 pt-4 pb-2">
      <div className="bg-primary/8 border border-primary/15 rounded-xl px-4 py-2.5 text-sm">
        {isDetecting ? (
          <div className="flex items-center gap-2">
            <Loader2 className="w-4 h-4 text-primary animate-spin flex-shrink-0" />
            <span className="text-muted-foreground">Loading your saved location…</span>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <MapPin className="w-4 h-4 text-primary flex-shrink-0" />
            <span className="text-foreground">
              Showing resources for{' '}
              <span className="font-semibold text-primary">
                {city ? `${city}, ` : ''}{province}
              </span>
            </span>
            <button
              onClick={() => setChanging((v) => !v)}
              className="ml-auto text-[11px] text-primary/80 hover:text-primary font-semibold whitespace-nowrap"
            >
              {changing ? 'Close' : 'Change location'}
            </button>
          </div>
        )}
        {changing && !isDetecting && (
          <div className="mt-3 pt-3 border-t border-primary/15">
            <LocationPicker onDone={() => setChanging(false)} />
          </div>
        )}
      </div>
    </div>
  );
}