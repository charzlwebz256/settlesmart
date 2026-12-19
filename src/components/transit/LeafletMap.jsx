import { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Loader2, LocateFixed, Bus } from 'lucide-react';
import { cn } from '@/lib/utils';
import { busKey, isDim } from '@/lib/etsLive';

const FALLBACK_CENTER = [53.5461, -113.4938];
const SAFE_BOTTOM = 'calc(1rem + env(safe-area-inset-bottom))';
// Street tiles that need no key and allow browser use. The second source takes
// over when the first refuses, which is what happens when OpenStreetMap's own
// servers block an app for tile policy reasons.
function tileSets() {
  return [
    {
      url: 'https://tile.openstreetmap.de/{z}/{x}/{y}.png',
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    },
    {
      url: 'https://{s}.tile.openstreetmap.fr/osmfr/{z}/{x}/{y}.png',
      subdomains: 'abc',
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors, tiles by OSM France',
    },
  ];
}

function dotIcon(color, size = 22) {
  return L.divIcon({
    className: '',
    html: `<div style="width:${size}px;height:${size}px;border-radius:9999px;background:${color};border:3px solid #fff;box-shadow:0 1px 5px rgba(0,0,0,.4)"></div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  });
}

function userIcon(heading) {
  const html = Number.isFinite(heading)
    ? `<svg width="40" height="40" viewBox="0 0 40 40" style="transform:rotate(${Math.round(heading)}deg)"><path d="M20 4 L28 30 L20 25 L12 30 Z" fill="#2563eb" stroke="#fff" stroke-width="2.5" stroke-linejoin="round"/></svg>`
    : `<div style="width:18px;height:18px;border-radius:9999px;background:#2563eb;border:3px solid #fff;box-shadow:0 1px 6px rgba(0,0,0,.45)"></div>`;
  return L.divIcon({ className: '', html, iconSize: [40, 40], iconAnchor: [20, 20] });
}

function busIcon(vehicle) {
  const color = vehicle?.route_color || '#0f766e';
  const dim = isDim(vehicle);
  const html = `<div style="width:30px;height:30px;border-radius:9999px;background:${color};border:2px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,.45);opacity:${dim ? 0.5 : 1};display:flex;align-items:center;justify-content:center">
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
        <rect x="4" y="4" width="16" height="12" rx="2"/><path d="M4 10h16"/><path d="M7 16v3M17 16v3"/>
      </svg>
    </div>`;
  return L.divIcon({ className: '', html, iconSize: [30, 30], iconAnchor: [15, 15] });
}

/**
 * The keyless map: the same journey, stops, live buses and pins as the Google
 * view, drawn on OpenStreetMap tiles with plain Leaflet. Used when Google
 * refuses the key on the address the app is running on.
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
  const [tilesBlocked, setTilesBlocked] = useState(false);
  const hostRef = useRef(null);
  const mapRef = useRef(null);
  const groupsRef = useRef({});
  const framedRef = useRef('');
  const handlers = useRef({});
  handlers.current = { onPickDestination, onZoomChange, onPinSelect, onVehicleSelect };

  const centre = useMemo(() => {
    if (userPosition) return [userPosition.lat, userPosition.lng];
    if (startCoords) return startCoords;
    return FALLBACK_CENTER;
  }, [userPosition?.lat, userPosition?.lng, startCoords?.join(',')]);

  // One map for the life of the fallback, on tiles that need no key.
  const tileRef = useRef({ index: 0, errors: 0, loaded: 0, layer: null });

  // Puts a tile source on the map, and moves to the next source when it refuses.
  const mountTiles = (map, index) => {
    const sets = tileSets();
    const set = sets[index];
    if (!set) return;
    if (tileRef.current.layer) map.removeLayer(tileRef.current.layer);
    tileRef.current = { index, errors: 0, loaded: 0, layer: null };

    // A source without {s} in its URL must not receive a subdomains option:
    // Leaflet would read a list that isn't there and fail to draw any tile.
    const layer = L.tileLayer(set.url, {
      maxZoom: 19,
      attribution: set.attribution,
      ...(set.subdomains ? { subdomains: set.subdomains } : {}),
    }).addTo(map);
    layer.on('tileload', () => {
      tileRef.current.loaded += 1;
      if (tileRef.current.loaded === 1) setTilesBlocked(false);
    });
    layer.on('tileerror', () => {
      tileRef.current.errors += 1;
      if (tileRef.current.loaded > 0) return;
      if (tileRef.current.errors < 2) return;
      if (index + 1 < sets.length) mountTiles(map, index + 1);
      else setTilesBlocked(true);
    });
    tileRef.current.layer = layer;
  };

  useEffect(() => {
    if (!hostRef.current || mapRef.current) return undefined;
    const map = L.map(hostRef.current, { zoomControl: false, preferCanvas: true }).setView(centre, 15);
    mountTiles(map, 0);
    map.on('click', (event) => handlers.current.onPickDestination?.({ lat: event.latlng.lat, lng: event.latlng.lng }));
    map.on('zoomend', () => handlers.current.onZoomChange?.(map.getZoom()));
    mapRef.current = map;

    // A container that was still laying out when Leaflet measured it paints grey.
    const settle = [setTimeout(() => map.invalidateSize(), 150), setTimeout(() => map.invalidateSize(), 700)];
    const onResize = () => map.invalidateSize();
    window.addEventListener('resize', onResize);

    return () => {
      settle.forEach(clearTimeout);
      window.removeEventListener('resize', onResize);
      map.remove();
      mapRef.current = null;
      groupsRef.current = {};
      framedRef.current = '';
    };
  }, []);

  const group = (name) => {
    const map = mapRef.current;
    if (!map) return null;
    if (!groupsRef.current[name]) groupsRef.current[name] = L.layerGroup().addTo(map);
    return groupsRef.current[name];
  };

  // The rider: a dot, or an arrowhead when a heading is known, plus the accuracy circle.
  useEffect(() => {
    const layer = group('user');
    if (!layer) return;
    layer.clearLayers();
    if (!userPosition) return;
    const point = [userPosition.lat, userPosition.lng];
    if (Number.isFinite(accuracy) && accuracy > 0) {
      L.circle(point, {
        radius: Math.max(accuracy, 5),
        color: '#2563eb',
        weight: 1,
        opacity: 0.4,
        fillColor: '#2563eb',
        fillOpacity: 0.15,
        interactive: false,
      }).addTo(layer);
    }
    L.marker(point, { icon: userIcon(heading), zIndexOffset: 900, interactive: false }).addTo(layer);
  }, [userPosition?.lat, userPosition?.lng, accuracy, heading]);

  // Start and destination pins answer a tap with their own details.
  useEffect(() => {
    const layer = group('pins');
    if (!layer) return;
    layer.clearLayers();
    if (startCoords) {
      L.marker(startCoords, { icon: dotIcon('#2563eb') })
        .on('click', () =>
          handlers.current.onPinSelect?.({ type: 'start', name: 'Starting point', lat: startCoords[0], lng: startCoords[1] })
        )
        .addTo(layer);
    }
    if (endCoords) {
      L.marker(endCoords, { icon: dotIcon('#ef4444') })
        .on('click', () =>
          handlers.current.onPinSelect?.({ type: 'destination', name: 'Your destination', lat: endCoords[0], lng: endCoords[1] })
        )
        .addTo(layer);
    }
  }, [startCoords?.join(','), endCoords?.join(',')]);

  // Every journey leg in its own style: walking dashed, riding in the route colour.
  useEffect(() => {
    const layer = group('route');
    if (!layer) return;
    layer.clearLayers();
    const legs = (routeLegs || []).filter((leg) => Array.isArray(leg.path) && leg.path.length > 1);
    if (legs.length) {
      legs.forEach((leg) => {
        const walking = leg.kind === 'walk' || leg.kind === 'bike';
        L.polyline(leg.path, {
          color: walking ? '#5f6368' : leg.color || '#1a73e8',
          weight: walking ? 4 : 6,
          opacity: walking ? 0.85 : 0.95,
          dashArray: walking ? '8 10' : null,
          interactive: false,
        }).addTo(layer);
      });
      return;
    }
    if (Array.isArray(routePath) && routePath.length > 1) {
      L.polyline(routePath, { color: '#2563eb', weight: 5, opacity: 0.9, interactive: false }).addTo(layer);
    }
  }, [routeLegs, routePath]);

  // Stops are drawn only when asked for, and capped so the view stays responsive.
  useEffect(() => {
    const layer = group('stops');
    if (!layer) return;
    layer.clearLayers();
    if (!showStops) return;
    const list = indexStops.length ? indexStops : nearbyStops;
    list
      .filter((stop) => Number.isFinite(stop.lat) && Number.isFinite(stop.lng))
      .slice(0, 300)
      .forEach((stop) => {
        L.circleMarker([stop.lat, stop.lng], {
          radius: 5,
          color: '#ffffff',
          weight: 2,
          fillColor: '#0ea5e9',
          fillOpacity: 0.95,
        })
          .on('click', () =>
            handlers.current.onPinSelect?.({ type: 'stop', name: stop.name, lat: stop.lat, lng: stop.lng, stop })
          )
          .addTo(layer);
      });
  }, [showStops, indexStops, nearbyStops]);

  // Live buses: one marker per vehicle, in its route colour.
  useEffect(() => {
    const layer = group('buses');
    if (!layer) return;
    layer.clearLayers();
    const list = liveVehicles || [];
    const all = focusVehicle
      ? [focusVehicle, ...list.filter((vehicle) => busKey(vehicle) !== busKey(focusVehicle))]
      : list;
    all.forEach((vehicle) => {
      if (!Number.isFinite(vehicle?.latitude) || !Number.isFinite(vehicle?.longitude)) return;
      const isFocus = Boolean(focusVehicle) && busKey(focusVehicle) === busKey(vehicle);
      L.marker([vehicle.latitude, vehicle.longitude], {
        icon: busIcon(vehicle),
        zIndexOffset: isFocus ? 800 : 400,
      })
        .on('click', () => handlers.current.onVehicleSelect?.(vehicle))
        .addTo(layer);
    });
  }, [liveVehicles, focusVehicle]);

  // Frame whatever is drawn, once per change of what that is.
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const points = [];
    (routeLegs || []).forEach((leg) => Array.isArray(leg.path) && leg.path.forEach((point) => points.push(point)));
    if (!points.length && Array.isArray(routePath)) routePath.forEach((point) => points.push(point));
    if (startCoords) points.push(startCoords);
    if (endCoords) points.push(endCoords);
    if (!points.length) return;
    const key = points.map((point) => point.join(',')).join('|');
    if (key === framedRef.current) return;
    framedRef.current = key;
    map.fitBounds(L.latLngBounds(points), { padding: [40, 40], maxZoom: 16 });
  }, [routeLegs, routePath, startCoords?.join(','), endCoords?.join(',')]);

  // Following a bus keeps it in view as it reports.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !vehicleFollow) return;
    const lat = focusVehicle?.latitude ?? userPosition?.lat;
    const lng = focusVehicle?.longitude ?? userPosition?.lng;
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
    map.panTo([lat, lng], { animate: true });
  }, [vehicleFollow, focusVehicle?.latitude, focusVehicle?.longitude, userPosition?.lat, userPosition?.lng]);

  return (
    <div className="absolute inset-0 z-[1]">
      {/* A refused tile is hidden rather than shown as a broken image, so the
          rider keeps a clean canvas with their route, stops and buses on it. */}
      <div
        ref={hostRef}
        className={cn('h-full w-full bg-muted', tilesBlocked && '[&_.leaflet-tile]:opacity-0')}
        aria-label="Transit map"
      />

      <div className="pointer-events-none absolute inset-x-0 top-0 z-[500] flex flex-col items-center gap-1.5 p-2">
        <span className="rounded-full border border-border/60 bg-card/95 px-3 py-1 text-[10px] font-semibold text-muted-foreground shadow backdrop-blur">
          OpenStreetMap view
        </span>
        {tilesBlocked && (
          <span className="rounded-xl border border-amber-500/40 bg-amber-50 px-3 py-1.5 text-[10px] font-semibold text-amber-900 shadow">
            Street tiles are blocked on this network. Your route, stops and buses still show.
          </span>
        )}
      </div>

      <div className="absolute right-3 z-[500] flex flex-col items-end gap-2" style={{ bottom: SAFE_BOTTOM }}>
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