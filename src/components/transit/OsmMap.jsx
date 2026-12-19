import { useEffect, useMemo } from 'react';
import {
  Circle,
  CircleMarker,
  MapContainer,
  Marker,
  Polyline,
  TileLayer,
  useMap,
  useMapEvents,
} from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Bus, Loader2, LocateFixed } from 'lucide-react';
import { cn } from '@/lib/utils';
import { busKey } from '@/lib/etsLive';
import { isValidLatLng, isValidPoint, validPath } from '@/lib/mapGuards';

const FALLBACK_CENTER = [53.5461, -113.4938];
const SAFE_BOTTOM = 'calc(1rem + env(safe-area-inset-bottom))';

// The tile template is fixed here, so a bad setting can only leave the plain
// background instead of throwing inside the map.
const TILE_URL = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
const TILE_SUBDOMAINS = ['a', 'b', 'c'];
const TILE_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';

function tileLayerProps() {
  try {
    if (typeof TILE_URL !== 'string' || !TILE_URL.includes('{z}')) return null;
    if (!Array.isArray(TILE_SUBDOMAINS) || TILE_SUBDOMAINS.length === 0) return null;
    return { url: TILE_URL, subdomains: TILE_SUBDOMAINS, attribution: TILE_ATTRIBUTION };
  } catch (_error) {
    return null;
  }
}

// Route colours and labels come from the open-data feed, so nothing from it is
// written into the page as markup.
function safeColor(value, fallback = '#0f766e') {
  return /^#[0-9a-f]{3,8}$/i.test(String(value || '')) ? value : fallback;
}

function escapeHtml(text) {
  return String(text ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  }[c]));
}

function dotIcon(color, size) {
  return L.divIcon({
    className: '',
    html: `<div style="width:${size}px;height:${size}px;border-radius:9999px;background:${color};border:3px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.45)"></div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  });
}

function busIcon(vehicle) {
  const color = safeColor(vehicle?.route_color);
  const label = escapeHtml(String(vehicle?.route_short || '').slice(0, 4));
  return L.divIcon({
    className: '',
    html: `<div style="display:flex;align-items:center;justify-content:center;min-width:22px;height:18px;padding:0 4px;border-radius:6px;background:${color};border:2px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.35);font:700 10px/1 Inter,sans-serif;color:#fff">${label}</div>`,
    iconSize: [26, 18],
    iconAnchor: [13, 9],
  });
}

// Everything that moves the view: a chosen stop, a planned route, the bus being
// followed, and the rider while they are navigating.
function MapSync({
  focus,
  routeLegs,
  routePath,
  userPosition,
  tracking,
  navigating,
  followBusKey,
  liveVehicles,
  onPickDestination,
  onZoomChange,
}) {
  const map = useMap();

  useMapEvents({
    click(event) {
      onPickDestination?.({ lat: event.latlng.lat, lng: event.latlng.lng });
    },
    zoomend() {
      onZoomChange?.(map.getZoom());
    },
  });

  useEffect(() => {
    onZoomChange?.(map.getZoom());
  }, []); // eslint-disable-line

  useEffect(() => {
    if (!focus) return;
    map.setView([focus.lat, focus.lng], focus.zoom || 13);
  }, [focus?.id]); // eslint-disable-line

  // A planned journey is framed in full, every leg included. A shape with bad
  // points keeps only its usable ones; a bad shape leaves the view alone.
  useEffect(() => {
    try {
      const legs = (routeLegs || [])
        .map((leg) => validPath(leg?.path))
        .filter((path) => path.length > 1);
      const path = legs.length ? legs.flatMap((points) => points) : validPath(routePath);
      if (path.length < 2) return;
      map.fitBounds(L.latLngBounds(path), { padding: [40, 40] });
    } catch (_error) {
      console.warn('Transit map: a route shape could not be framed.');
    }
  }, [routeLegs, routePath]);

  useEffect(() => {
    if (!tracking && !navigating) return;
    const bus = followBusKey
      ? (liveVehicles || []).find((vehicle) => busKey(vehicle) === followBusKey)
      : null;
    const at = isValidLatLng(bus?.latitude, bus?.longitude)
      ? [bus.latitude, bus.longitude]
      : isValidPoint(userPosition)
        ? [userPosition.lat, userPosition.lng]
        : null;
    if (at) map.panTo(at);
  }, [tracking, navigating, followBusKey, userPosition?.lat, userPosition?.lng]);

  return null;
}

/**
 * The transit map drawn from OpenStreetMap. Used when Google Maps refuses the
 * key or cannot be reached, so the rider always has a map of their journey.
 */
export default function OsmMap({
  userPosition,
  accuracy,
  startCoords,
  endCoords,
  routeLegs = [],
  routePath = [],
  nearbyStops = [],
  indexStops = [],
  liveVehicles = [],
  focus,
  onPickDestination,
  onPinSelect,
  onVehicleSelect,
  onZoomChange,
  showStops,
  stopsPinned,
  onToggleStops,
  onLocate,
  locating,
  navigating,
  tracking,
  followBusKey,
}) {
  const center = isValidPoint(userPosition)
    ? [userPosition.lat, userPosition.lng]
    : Array.isArray(startCoords) && isValidLatLng(startCoords[0], startCoords[1])
      ? startCoords
      : FALLBACK_CENTER;
  const tiles = tileLayerProps();

  const userIcon = useMemo(() => dotIcon('#2563eb', 18), []);
  const startIcon = useMemo(() => dotIcon('#2563eb', 14), []);
  const endIcon = useMemo(() => dotIcon('#ef4444', 14), []);

  const buses = useMemo(() => {
    try {
      return (liveVehicles || [])
        .filter((vehicle) => isValidLatLng(vehicle?.latitude, vehicle?.longitude))
        .slice(0, 150);
    } catch (_error) {
      return [];
    }
  }, [liveVehicles]);

  // The nearby list is always useful; the whole network only while the stops
  // toggle pins it on.
  const stops = useMemo(() => {
    try {
      const list = showStops
        ? [...(nearbyStops || []).slice(0, 120), ...(indexStops || []).slice(0, 800)]
        : (nearbyStops || []).slice(0, 80);
      return list.filter((stop) => isValidLatLng(stop?.lat, stop?.lng));
    } catch (_error) {
      return [];
    }
  }, [showStops, nearbyStops, indexStops]);

  // Each leg keeps only its usable points, and is dropped when fewer than two remain.
  const legs = (routeLegs || [])
    .map((leg) => ({ ...leg, path: validPath(leg?.path) }))
    .filter((leg) => leg.path.length > 1);
  const plainPath = validPath(routePath);
  const radius = Number.isFinite(accuracy) ? Math.max(accuracy, 5) : 0;

  return (
    <div className="relative h-full min-h-[280px] w-full overflow-hidden bg-muted">
      <MapContainer
        center={center}
        zoom={userPosition ? 15 : 14}
        zoomControl={false}
        className="absolute inset-0 h-full w-full"
      >
        {tiles && <TileLayer {...tiles} />}

        {legs.map((leg, index) => {
          const walking = leg.kind === 'walk' || leg.kind === 'bike';
          return (
            <Polyline
              key={`leg-${index}`}
              positions={leg.path}
              pathOptions={{
                color: walking ? '#5f6368' : safeColor(leg.color, '#1a73e8'),
                weight: walking ? 4 : 6,
                opacity: walking ? 0.9 : 0.95,
                dashArray: walking ? '6 8' : undefined,
              }}
            />
          );
        })}

        {!legs.length && plainPath.length > 1 && (
          <Polyline
            positions={plainPath}
            pathOptions={{ color: '#2563eb', weight: 5, opacity: 0.9 }}
          />
        )}

        {userPosition && radius > 0 && (
          <Circle
            center={[userPosition.lat, userPosition.lng]}
            radius={radius}
            pathOptions={{ color: '#2563eb', weight: 1, fillColor: '#2563eb', fillOpacity: 0.15 }}
          />
        )}
        {userPosition && (
          <Marker position={[userPosition.lat, userPosition.lng]} icon={userIcon} zIndexOffset={900} />
        )}

        {startCoords && <Marker position={startCoords} icon={startIcon} />}
        {endCoords && <Marker position={endCoords} icon={endIcon} />}

        {stops.map((stop, index) => (
          <CircleMarker
            key={`stop-${stop.id || stop.name}-${index}`}
            center={[stop.lat, stop.lng]}
            radius={3}
            pathOptions={{ color: '#ffffff', weight: 1, fillColor: '#0ea5e9', fillOpacity: 0.9 }}
            eventHandlers={{
              click: () =>
                onPinSelect?.({ type: 'stop', name: stop.name, lat: stop.lat, lng: stop.lng, stop }),
            }}
          />
        ))}

        {buses.map((vehicle) => (
          <Marker
            key={busKey(vehicle)}
            position={[vehicle.latitude, vehicle.longitude]}
            icon={busIcon(vehicle)}
            zIndexOffset={600}
            eventHandlers={{ click: () => onVehicleSelect?.(vehicle) }}
          />
        ))}

        <MapSync
          focus={focus}
          routeLegs={routeLegs}
          routePath={routePath}
          userPosition={userPosition}
          tracking={tracking}
          navigating={navigating}
          followBusKey={followBusKey}
          liveVehicles={liveVehicles}
          onPickDestination={onPickDestination}
          onZoomChange={onZoomChange}
        />
      </MapContainer>

      <div className="absolute right-3 z-10" style={{ bottom: SAFE_BOTTOM }}>
        <button
          onClick={onLocate}
          aria-label="Locate me"
          className="flex h-14 w-14 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-xl transition-transform active:scale-95"
        >
          {locating ? <Loader2 className="h-5 w-5 animate-spin" /> : <LocateFixed className="h-5 w-5" />}
        </button>
      </div>

      <button
        onClick={onToggleStops}
        className={cn(
          'absolute left-3 z-10 flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3 py-2 text-[11px] font-semibold shadow-lg backdrop-blur transition-colors',
          stopsPinned
            ? 'border-primary bg-primary text-primary-foreground'
            : 'border-border/60 bg-card/95 text-foreground hover:bg-card'
        )}
        style={{ bottom: SAFE_BOTTOM }}
      >
        <Bus className="h-3.5 w-3.5" />
        {stopsPinned ? 'Hide stops' : 'Transit stops'}
      </button>
    </div>
  );
}