import { useState } from 'react';
import { MapPin, Crosshair, Loader2, Check } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { PROVINCES, citiesFor } from '@/data/canadaLocations';
import { useLocation_ } from '@/lib/LocationContext';
import { isInCanada } from '@/lib/geo';

// A Canadian postal code's first letter fixes the province, so the visitor can
// type a postal code instead of hunting through a list.
const POSTAL_PROVINCE = {
  A: 'Newfoundland and Labrador', B: 'Nova Scotia', C: 'Prince Edward Island',
  E: 'New Brunswick', G: 'Quebec', H: 'Quebec', J: 'Quebec',
  K: 'Ontario', L: 'Ontario', M: 'Ontario', N: 'Ontario', P: 'Ontario',
  R: 'Manitoba', S: 'Saskatchewan', T: 'Alberta', V: 'British Columbia',
  X: 'Nunavut', Y: 'Yukon',
};

const field = 'w-full px-3 py-2 rounded-lg border border-border/60 bg-background text-sm focus:ring-2 focus:ring-primary/20 focus:outline-none';

// Manual Canadian location entry: province, city or postal code, with GPS as an
// option that is only accepted when it is precise and actually in Canada.
export default function LocationPicker({ onDone, allowGps = true }) {
  const { city, province, setLocation } = useLocation_();
  const [pickProvince, setPickProvince] = useState(province || '');
  const [pickCity, setPickCity] = useState(city || '');
  const [postal, setPostal] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  const cities = citiesFor(pickProvince);

  const handlePostal = (value) => {
    const clean = value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
    setPostal(clean);
    const mapped = POSTAL_PROVINCE[clean[0]];
    if (mapped) {
      setPickProvince(mapped);
      setNote('');
    }
  };

  const save = () => {
    if (!pickProvince || !pickCity) {
      setNote('Choose your province and city.');
      return;
    }
    setLocation(pickCity, pickProvince);
    setNote('');
    onDone?.();
  };

  const useGps = () => {
    if (!navigator.geolocation) {
      setNote('This browser cannot use GPS. Choose your city above.');
      return;
    }
    setBusy(true);
    setNote('');
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const point = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        const accuracy = pos.coords.accuracy;
        if (!isInCanada(point)) {
          setBusy(false);
          setNote('Your device reports a location outside Canada. Choose your Canadian city above.');
          return;
        }
        if (!Number.isFinite(accuracy) || accuracy > 2000) {
          setBusy(false);
          setNote('The GPS fix is too rough to trust. Choose your city above.');
          return;
        }
        try {
          const { data } = await base44.functions.invoke('localAreaInfo', {
            action: 'reverse_geocode',
            ...point,
          });
          if (data?.in_canada && data?.province) {
            setPickProvince(data.province);
            setPickCity(data.city || '');
            setNote('Found your city. Check it, then save.');
          } else {
            setNote('Could not confirm a Canadian city. Choose it above.');
          }
        } catch (_error) {
          setNote('Could not look up your city. Choose it above.');
        }
        setBusy(false);
      },
      () => {
        setBusy(false);
        setNote('Location permission was refused. Choose your city above.');
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
    );
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-1.5 text-[11px] font-semibold text-muted-foreground">
        <MapPin className="w-3.5 h-3.5 text-primary" />
        Canada · choose your location
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <label className="block">
          <span className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">Province or territory</span>
          <select
            value={pickProvince}
            onChange={(e) => { setPickProvince(e.target.value); setPickCity(''); }}
            className={`${field} mt-1`}
          >
            <option value="">Select a province</option>
            {PROVINCES.map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
        </label>

        <label className="block">
          <span className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">City</span>
          <select
            value={pickCity}
            onChange={(e) => setPickCity(e.target.value)}
            disabled={!pickProvince}
            className={`${field} mt-1 disabled:opacity-60`}
          >
            <option value="">{pickProvince ? 'Select a city' : 'Pick a province first'}</option>
            {cities.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </label>
      </div>

      <label className="block">
        <span className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">Or enter your postal code</span>
        <input
          value={postal}
          onChange={(e) => handlePostal(e.target.value)}
          placeholder="e.g. T5J 0N3"
          inputMode="text"
          autoComplete="postal-code"
          className={`${field} mt-1`}
        />
      </label>

      {note && <p className="text-[11px] text-muted-foreground leading-snug">{note}</p>}

      <div className="flex flex-wrap gap-2">
        <button
          onClick={save}
          className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground hover:bg-primary/90 transition-colors"
        >
          <Check className="w-3.5 h-3.5" /> Save location
        </button>
        {allowGps && (
          <button
            onClick={useGps}
            disabled={busy}
            className="inline-flex items-center gap-1.5 rounded-xl border border-border/60 px-4 py-2 text-xs font-semibold hover:bg-muted transition-colors disabled:opacity-60"
          >
            {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Crosshair className="w-3.5 h-3.5 text-primary" />}
            {busy ? 'Checking…' : 'Use my GPS'}
          </button>
        )}
      </div>
    </div>
  );
}