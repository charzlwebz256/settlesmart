import { useEffect, useMemo } from 'react';
import L from 'leaflet';
import {
  MapContainer,
  TileLayer,
  Marker,
  Polyline,
  Circle,
  CircleMarker,
  useMap,
  useMapEvents,
} from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import { Loader2, LocateFixed, Bus } from 'lucide-react';
import { cn } from '@/lib/utils';
import { busKey, isDim, shortLabel } from '@/lib/etsLive';

const FALLBACK_CENTER = [53.5461, -113.4938];
const SAFE_BOTTOM = 'calc(1rem + env(safe-area-inset-bottom))';

// Small round icon built from markup, so no image assets are needed.
function dotIcon(color, size = 22) {
  return L.divIcon({
    className: '',
    html: `<div style="width:${size}px;height:${size}px;border-radius:9999px;background:${color};border:3px solid #ffffff;box-shadow:0 1px 5px rgba(0,0,0,.4)"></div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  });
}

// The rider: an arrowhead when a heading is known, a plain blue dot otherwise.
function userIcon(heading) {
  const inner = Number.isFinite(heading)
    ? `<svg width="40" height="40" viewBox="0 0 40 40" style="transform:rotate(${Math.round(heading)}deg)"><path d="M20 4 L28 30 L20 25 L12 30 Z" fill="#2563eb" stroke="#ffffff" stroke-width="2.5" stroke-linejoin="round"/></svg>`
    : `<div style="width:18px;height:18px;border-radius:9999px;background:#2563eb;border:3px solid #ffffff;box-shadow:0 1px 6px rgba(0,0,0,.45)"></div>`;
  return L.divIcon({ className: '', html: inner, iconSize: [40, 40], iconAnchor: [20, 20] });
}

// A reporting bus: a bus glyph in its route colour, turned to its bearing.
function busIcon(vehicle) {
  const color = vehicle?.route_color || '#0f766e';
  const turn = Number.isFinite(vehicle?.bearing) ? Math.round(vehicle.bearing) : 0;
  const dim = isDim(vehicle);
  const html = `<div style="width:32px;height:32px;border-radius:9999px;background:${color};border:2px solid #ffffff;box-shadow:0 2px 8px rgba(0,0,0,.45);opacity:${dim ? 0.5 : 1};display:flex;align-items:center;justify-content:center;transform:rotate(${turn}deg)">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="transform:rotate(${-turn}deg)">
        <path d="M4 4h16v12H4z"/><path d="M4 10h16"/><path d="M7 16v3M17 16v3"/>
      </svg>
    </div>`;
  return L.divIcon({ className: '', html, iconSize: [32, 32], iconAnchor: [16, 16] });
}

function MapEvents({ onPickDestination, onZoomChange }) {
  useMapEvents({
    click(event) {
      onPickDestination?.({ lat: event.latlng.lat, lng: event.latlng.lng });
    },
    zoomend(event) {
      onZoomChange?.(event.target.getZoom());
    },
  });
  return null;
}

// Frames everything that is drawn, once per change of what that is.
function FitPoints({ points, enabled }) {
  const map = useMap();
  const key = points.length ? points.map((p) => p.join(',')).join('|') : '';
  useEffect(() => {
    if (!enabled || !points.length) return;
    map.fitBounds(L.latLngBounds(points), { padding: [40, 40], maxZoom: 16 });
  }, [key, enabled]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

function FollowView({ position, vehicle, follow }) {
  const map = useMap();
  const lat = vehicle?.latitude ?? position?.lat;
  const lng = vehicle?.longitude ?? position?.lng;
  useEffect(() => {
    if (!follow || !Number.isFinite(lat) || !Number.isFinite(lng)) return;
    map.panTo([lat, lng], { animate: true });
  }, [follow, lat, lng]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

function SizeGuard() {
  const map = useMap();
  useEffect(() => {
    const timers = [setTimeout(() => map.invalidateSize(), 120), setTimeout(() => map.invalidateSize(), 600)];
    const onResize = () => map.invalidateSize();
    window.addEventListener('resize', onResize);
    return () => {
      timers.forEach(clearTimeout);
      window.removeEventListener('resize', onResize);
    };
  }, [map]);
  return null;
}

/**
 * The keyless map: the same journey, stops, buses and pins as the Google view,
 * drawn on OpenStreetMap tiles. Used when Google refuses the key on this address.
 */
export default function LeafletMap({
  userPosition,
  accuracy,
  heading,
  startCoords,
  endCoords,
  routePath,
  routeLegs,
  nearbyStops = [],
  indexStops = [],
  liveVehicles = [],
  focusVehicle = null,
  vehicleFollow = false,
  showStops,
  stopsPinned,
  stopsLoading,
  onToggleStops,
  onZoomChange,
  onPickDestination,
  onPinSelect,
  onVehicleSelect,
  onLocate,
  locating,
}) {
  const centre = useMemo(() => {
    if (userPosition) return [userPosition.lat, userPosition.lng];
    if (startCoords) return startCoords;
    return FALLBACK_CENTER;
  }, [userPosition?.lat, userPosition?.lng, startCoords?.join(',')]);

  // Every drawn leg, in its own style: walking dashed, riding in the route colour.
  const legs = (routeLegs || []).filter((leg) => Array.isArray(leg.path) && leg.path.length > 1);
  const singlePath = !legs.length && Array.isArray(routePath) ? routePath : [];

  const framePoints = useMemo(() => {
    const points = [];
    if (legs.length) legs.forEach((leg) => leg.path.forEach((point) => points.push(point)));
    else singlePath.forEach((point) => points.push(point));
    if (startCoords) points.push(startCoords);
    if (endCoords) points.push(endCoords);
    return points;
  }, [legs, singlePath, startCoords?.join(','), endCoords?.join(',')]);

  // Stops are drawn only when asked for, and capped so the view stays responsive.
  const stopPoints = useMemo(() => {
    if (!showStops) return [];
    const list = indexStops.length ? indexStops : nearbyStops;
    return list.filter((stop) => Number.isFinite(stop.lat) && Number.isFinite(stop.lng)).slice(0, 300);
  }, [showStops, indexStops, nearbyStops]);

  const vehicles = useMemo(() => {
    const list = liveVehicles || [];
    if (!focusVehicle) return list;
    return [focusVehicle, ...list.filter((vehicle) => busKey(vehicle) !== busKey(focusVehicle))];
  }, [liveVehicles, focusVehicle]);

  return (
    <div className="absolute inset-0 z-[1]">
      <MapContainer
        center={centre}
        zoom={userPosition ? 16 : 14}
        scrollWheelZoom
        zoomControl={false}
        className="h-full w-full"
        style={{ height: '100%', width: '100%' }}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          maxZoom={19}
        />
        <SizeGuard />
        <MapEvents onPickDestination={onPickDestination} onZoomChange={onZoomChange} />
        <FitPoints points={framePoints} enabled={framePoints.length > 0} />
        <FollowView position={userPosition} vehicle={vehicleFollow ? focusVehicle : null} follow={vehicleFollow} />

        {userPosition && (
          <>
            <Circle
              center={[userPosition.lat, userPosition.lng]}
              radius={Number.isFinite(accuracy) ? Math.max(accuracy, 5) : 0}
              pathOptions={{ color: '#2563eb', weight: 1, opacity: 0.4, fillColor: '#2563eb', fillOpacity: 0.15 }}
            />
            <Marker position={[userPosition.lat, userPosition.lng]} icon={userIcon(heading)} zIndexOffset={900} />
          </>
        )}

        {startCoords && (
          <Marker
            position={startCoords}
            icon={dotIcon('#2563eb')}
            eventHandlers={{
              click: () =>
                onPinSelect?.({ type: 'start', name: 'Starting point', lat: startCoords[0], lng: startCoords[1] }),
            }}
          />
        )}
        {endCoords && (
          <Marker
            position={endCoords}
            icon={dotIcon('#ef4444')}
            eventHandlers={{
              click: () =>
                onPinSelect?.({ type: 'destination', name: 'Your destination', lat: endCoords[0], lng: endCoords[1] }),
            }}
          />
        )}

        {legs.map((leg, index) => {
          const walking = leg.kind === 'walk' || leg.kind === 'bike';
          return (
            <Polyline
              key={`leg-${index}`}
              positions={leg.path}
              pathOptions={{
                color: walking ? '#5f6368' : leg.color || '#1a73e8',
                weight: walking ? 4 : 6,
                opacity: walking ? 0.85 : 0.95,
                dashArray: walking ? '8 10' : null,
              }}
            />
          );
        })}
        {singlePath.length > 1 && (
          <Polyline positions={singlePath} pathOptions={{ color: '#2563eb', weight: 5, opacity: 0.9 }} />
        )}

        {stopPoints.map((stop, index) => (
          <CircleMarker
            key={`stop-${stop.id || index}`}
            center={[stop.lat, stop.lng]}
            radius={5}
            pathOptions={{ color: '#ffffff', weight: 2, fillColor: '#0ea5e9', fillOpacity: 0.95 }}
            eventHandlers={{
              click: () =>
                onPinSelect?.({ type: 'stop', name: stop.name, lat: stop.lat, lng: stop.lng, stop }),
            }}
          />
        ))}

        {vehicles.map((vehicle) => {
          if (!Number.isFinite(vehicle?.latitude) || !Number.isFinite(vehicle?.longitude)) return null;
          const isFocus = Boolean(focusVehicle) && busKey(focusVehicle) === busKey(vehicle);
          return (
            <Marker
              key={busKey(vehicle)}
              position={[vehicle.latitude, vehicle.longitude]}
              icon={busIcon(vehicle)}
              zIndexOffset={isFocus ? 800 : 400}
              title={shortLabel(vehicle)}
              eventHandlers={{ click: () => onVehicleSelect?.(vehicle) }}
            />
          );
        })}
      </MapContainer>

      <div className="pointer-events-none absolute inset-x-0 top-0 z-[2] flex justify-center p-2">
        <span className="pointer-events-auto rounded-full border border-border/60 bg-card/95 px-3 py-1 text-[10px] font-semibold text-muted-foreground shadow backdrop-blur">
          OpenStreetMap view · Google Maps is not enabled for this address
        </span>
      </div>

      <div className="absolute right-3 z-[2] flex flex-col items-end gap-2" style={{ bottom: SAFE_BOTTOM }}>
        <button
          onClick={onToggleStops}
          className={cn(
            'flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3 py-2 text-[11px] font-semibold shadow-lg backdrop-blur',
            stopsPinned
              ? 'border-primary bg-primary text-primary-foreground'
              : 'border-border/60 bg-card/95 text-foreground'
          )}
        >
          {stopsLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Bus className="h-3.5 w-3.5" />}
          {stopsPinned ? 'Hide stops' : 'Transit stops'}
        </button>
        <button
          onClick={onLocate}
          aria-label="Locate me"
          className="flex h-14 w-14 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-xl active:scale-95"
        >
          {locating ? <Loader2 className="h-5 w-5 animate-spin" /> : <LocateFixed className="h-5 w-5" />}
        </button>
      </div>
    </div>
  );
}