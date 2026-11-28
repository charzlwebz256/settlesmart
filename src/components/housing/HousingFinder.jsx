import { useMemo, useState } from 'react';
import { Search, ShieldAlert, MapPin, CheckCircle2, AlertTriangle } from 'lucide-react';
import { HOUSING_CATEGORIES, RENTAL_PLATFORMS } from '@/data/housingDirectory';
import PlatformCard from '@/components/housing/PlatformCard';
import { Input } from '@/components/ui/input';
import { MobileSelect as Select, MobileSelectContent as SelectContent, MobileSelectItem as SelectItem, MobileSelectTrigger as SelectTrigger, MobileSelectValue as SelectValue } from '@/components/ui/mobile-select';
import { PROVINCES } from '@/data/canadaLocations';
import { formatPostalCode, validatePostalCode, postalProvinceMatches } from '@/lib/canadaPostal';

// Where to actually search for a place, by type of home, in the person's own location.
export default function HousingFinder() {
  const [category, setCategory] = useState('all');
  const [query, setQuery] = useState('');
  const [province, setProvince] = useState('');
  const [city, setCity] = useState('');
  const [postal, setPostal] = useState('');

  const postalCheck = validatePostalCode(postal);
  const provinceMismatch = postalCheck.valid && province && !postalProvinceMatches(postalCheck.province, province);
  const effectiveProvince = postalCheck.valid && !provinceMismatch ? postalCheck.province : province;

  // Everything typed in the one search bar narrows the platforms: a postal code,
  // a city or a province all count, and the location itself is shown on each card.
  const search = useMemo(() => {
    const parts = [query, city, effectiveProvince, postalCheck.valid ? postalCheck.formatted : postal]
      .map((part) => String(part || '').trim().toLowerCase())
      .filter(Boolean);
    return parts;
  }, [query, city, effectiveProvince, postal, postalCheck.valid, postalCheck.formatted]);

  const locationLabel = useMemo(() => {
    const place = [city.trim(), effectiveProvince].filter(Boolean).join(', ');
    const code = postalCheck.valid ? postalCheck.formatted : '';
    if (!place && !code) return 'Canada';
    return ['Canada', place, code].filter(Boolean).join(' · ');
  }, [city, effectiveProvince, postalCheck.valid, postalCheck.formatted]);

  const platforms = useMemo(
    () =>
      RENTAL_PLATFORMS.filter((platform) => {
        const inCategory = category === 'all' || platform.categories.includes(category);
        const text = `${platform.name} ${platform.kind} ${platform.description} ${platform.features.join(' ')}`.toLowerCase();
        const matchesText = search.every((term) => text.includes(term) || term.length < 3);
        return inCategory && matchesText;
      }),
    [category, search]
  );

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-border/60 bg-card p-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search a platform, city, province or postal code"
            className="h-10 rounded-xl pl-9"
          />
        </div>

        <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3">
          <Select value={province || 'all'} onValueChange={(value) => setProvince(value === 'all' ? '' : value)}>
            <SelectTrigger className="h-10 rounded-xl text-xs">
              <SelectValue placeholder="Province" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All provinces</SelectItem>
              {PROVINCES.map((name) => (
                <SelectItem key={name} value={name}>{name}</SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Input
            value={city}
            onChange={(event) => setCity(event.target.value)}
            placeholder="City"
            className="h-10 rounded-xl text-xs"
          />

          <Input
            value={postal}
            onChange={(event) => setPostal(formatPostalCode(event.target.value))}
            placeholder="Postal code (A1A 1A1)"
            className="h-10 rounded-xl text-xs uppercase"
            maxLength={7}
          />
        </div>

        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
          {HOUSING_CATEGORIES.map((option) => (
            <button
              key={option.id}
              type="button"
              onClick={() => setCategory(option.id)}
              className={`rounded-full px-3 py-1.5 text-[11px] font-semibold transition-colors ${
                category === option.id
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-muted text-muted-foreground hover:text-foreground'
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>

        <div className="mt-2.5 flex flex-wrap items-center gap-2 border-t border-border/40 pt-2.5 text-[11px]">
          <MapPin className="h-3.5 w-3.5 text-primary" />
          <span className="font-semibold text-foreground">{locationLabel}</span>
          {postalCheck.valid ? (
            <span className="inline-flex items-center gap-1 text-emerald-600">
              <CheckCircle2 className="h-3 w-3" /> Valid Canadian postal code
            </span>
          ) : postal ? (
            <span className="text-muted-foreground">Keep typing the postal code (A1A 1A1)</span>
          ) : (
            <span className="text-muted-foreground">Add your city or postal code to search your own area</span>
          )}
        </div>

        {provinceMismatch && (
          <div className="mt-2 flex items-start gap-2 rounded-xl bg-destructive/10 p-2.5">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 flex-shrink-0 text-destructive" />
            <p className="text-[11px] leading-relaxed text-destructive">
              That postal code belongs to {postalCheck.province}, not {province}. Choose the matching province so the
              listings open in the right place.
            </p>
          </div>
        )}
      </div>

      <div className="flex items-start gap-2 rounded-xl bg-accent/10 p-3">
        <ShieldAlert className="mt-0.5 h-4 w-4 flex-shrink-0 text-accent" />
        <p className="text-[11px] leading-relaxed text-muted-foreground">
          These are Canadian listing sites. SettleSmart does not verify individual listings or landlords, and never shows
          a listing from another country. View the place in person and never send a deposit before you have seen it and
          signed a lease.
        </p>
      </div>

      {platforms.length === 0 ? (
        <p className="rounded-2xl border border-border/60 bg-card p-6 text-center text-xs text-muted-foreground">
          No platform matches that search. Try a broader word, another city, or pick another category.
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {platforms.map((platform) => (
            <PlatformCard key={platform.name} platform={platform} locationLabel={locationLabel} />
          ))}
        </div>
      )}
    </div>
  );
}