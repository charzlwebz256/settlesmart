import { ExternalLink, Loader2, MapPin, Navigation, Route } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { PROVINCES, citiesFor } from '@/data/canadaLocations';
import MyLocationCard from './MyLocationCard';
import RouteSummary from './RouteSummary';
import RouteOptions from './RouteOptions';

const inputClass =
  'w-full px-3 py-2 rounded-lg border border-border/60 bg-background text-sm focus:ring-2 focus:ring-primary/20 focus:outline-none';

// The left column of the transit map: my location, directions, itinerary and nearby stations.
export default function TransitControlPanel({
  modes,
  selectedMode,
  onModeChange,
  onSubmit,
  routeLoading,
  canSubmit,
  myAddress,
  myPostal,
  accuracy,
  locating,
  resolvingAddress,
  locationError,
  hasPosition,
  locationConfirmed,
  onLocate,
  routeData,
  busStations,
  startLabel,
  endLabel,
  routeOptions,
  selectedOption,
  onSelectOption,
  onStartNavigation,
  navigating,
  viewProvince,
  viewCity,
  onViewProvince,
  onViewCity,
  onShowCity,
  cityLoading,
}) {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-heading font-bold text-lg flex items-center gap-2 leading-tight">
          <Navigation className="w-4 h-4 text-primary flex-shrink-0" />
          Directions & Transit
        </h1>
        <p className="text-[11px] text-muted-foreground mt-0.5 leading-snug">
          GPS routing · Tap the map to set a destination
        </p>
      </div>

      {/* Any city or province in Canada can be brought onto the map, not just
          the rider's own position. */}
      <section className="rounded-2xl border border-border/60 bg-card p-3 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <p className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">City on the map</p>
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          <select
            value={viewProvince}
            onChange={(event) => onViewProvince(event.target.value)}
            aria-label="Province or territory"
            className={inputClass}
          >
            <option value="">All provinces</option>
            {PROVINCES.map((name) => (
              <option key={name} value={name}>{name}</option>
            ))}
          </select>
          <select
            value={viewCity}
            onChange={(event) => onViewCity(event.target.value)}
            aria-label="City"
            className={inputClass}
          >
            <option value="">Choose a city</option>
            {citiesFor(viewProvince).map((name) => (
              <option key={name} value={name}>{name}</option>
            ))}
          </select>
        </div>
        <Button
          size="sm"
          variant="outline"
          onClick={onShowCity}
          disabled={!viewCity || cityLoading}
          className="w-full rounded-lg gap-1.5"
        >
          {cityLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <MapPin className="w-3.5 h-3.5" />}
          {cityLoading ? 'Finding the city…' : 'Show this city on the map'}
        </Button>
      </section>

      <MyLocationCard
        address={myAddress}
        postalCode={myPostal}
        accuracy={accuracy}
        locating={locating}
        resolving={resolvingAddress}
        error={locationError}
        hasPosition={hasPosition}
        confirmed={locationConfirmed}
        onLocate={onLocate}
      />

      <section className="rounded-2xl border border-border/60 bg-card p-3 space-y-3">
        {/* Transport mode */}
        <div className="space-y-1.5">
          <label className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">Transport mode</label>
          <div className="grid grid-cols-4 gap-1.5">
            {modes.map((m) => (
              <button
                key={m.id}
                onClick={() => onModeChange(m.id)}
                className={cn(
                  'px-1 py-2 rounded-lg border text-[11px] font-medium transition-all flex flex-col items-center gap-1',
                  selectedMode === m.id
                    ? 'bg-primary text-primary-foreground border-primary'
                    : 'bg-card border-border/50 text-muted-foreground hover:border-primary/30'
                )}
              >
                <m.icon className="w-4 h-4" />
                {m.label}
              </button>
            ))}
          </div>
        </div>

        <Button
          onClick={onSubmit}
          disabled={!canSubmit || routeLoading}
          className="w-full rounded-lg gap-2 bg-primary hover:bg-primary/90"
        >
          {routeLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Route className="w-4 h-4" />}
          {routeLoading ? 'Finding route...' : 'Get Route'}
        </Button>
      </section>

      {/* Itinerary */}
      {routeData && <RouteSummary route={routeData} startLabel={startLabel} endLabel={endLabel} />}

      {/* Pick the route to take, then start it */}
      <RouteOptions
        options={routeOptions}
        selectedIndex={selectedOption}
        onSelect={onSelectOption}
        onStart={onStartNavigation}
        navigating={navigating}
      />

      {/* Nearby bus stations */}
      {busStations.length > 0 && (
        <section className="bg-card rounded-2xl border border-border/60 p-3 space-y-2">
          <p className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">Nearby bus stations</p>
          {busStations.map((bs, i) => (
            <div key={i} className="text-[11px] p-2 bg-muted/30 rounded-lg">
              <div className="font-medium text-foreground">{bs.name}</div>
              {Array.isArray(bs.buses) && bs.buses.length > 0 && (
                <div className="text-muted-foreground">Buses: {bs.buses.join(', ')}</div>
              )}
            </div>
          ))}
          <a
            href="https://www.edmonton.ca/ets/route-schedules-and-maps"
            target="_blank"
            rel="noopener noreferrer"
            className="text-[11px] text-primary hover:underline font-semibold flex items-center gap-1"
          >
            View ETS Routes & Schedules
            <ExternalLink className="w-2.5 h-2.5" />
          </a>
        </section>
      )}
    </div>
  );
}