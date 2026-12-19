import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Layers,
  Loader2,
  LocateFixed,
  Navigation,
  Map as MapIcon,
  Mountain,
  Satellite,
  Bus,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { loadGoogleMaps, onMapsAuthFailure } from '@/lib/googleMaps';
import { bearingBetween, distanceMeters } from '@/lib/geo';
import DirectionArrow from '@/components/transit/DirectionArrow';
import LeafletMap from '@/components/transit/LeafletMap';
import MapBoundary from '@/components/transit/MapBoundary';
import { busKey, isDim, shortLabel } from '@/lib/etsLive';
import { buildPath, distanceAlong, pointAlong } from '@/lib/busMotion';

const MAP_TYPES = [
  { id: 'roadmap', label: 'Map', icon: MapIcon },
  { id: 'satellite', label: 'Satellite', icon: Satellite },
  { id: 'hybrid', label: 'Hybrid', icon: Layers },
  { id: 'terrain', label: 'Terrain', icon: Mountain },
];

// The map in the app's own dark mode: streets, parks and water turned down, so
// the route, the stops and the live bus carry the colour.
const DARK_STYLE = [
  { elementType: 'geometry', stylers: [{ color: '#1c2129' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#1c2129' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#8a94a6' }] },
  { featureType: 'administrative', elementType: 'geometry', stylers: [{ color: '#2a313d' }] },
  { featureType: 'poi', elementType: 'geometry', stylers: [{ color: '#232a35' }] },
  { featureType: 'poi', elementType: 'labels.text.fill', stylers: [{ color: '#6f7a8b' }] },
  { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#2d3542' }] },
  { featureType: 'road', elementType: 'geometry.stroke', stylers: [{ color: '#1a1f27' }] },
  { featureType: 'road', elementType: 'labels.text.fill', stylers: [{ color: '#98a3b4' }] },
  { featureType: 'road.highway', elementType: 'geometry', stylers: [{ color: '#3b4658' }] },
  { featureType: 'transit', elementType: 'geometry', stylers: [{ color: '#2b3340' }] },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#131f2c' }] },
  { featureType: 'water', elementType: 'labels.text.fill', stylers: [{ color: '#4b5c70' }] },
];

const FALLBACK_CENTER = { lat: 53.5461, lng: -113.4938 };
const SAFE_BOTTOM = 'calc(1rem + env(safe-area-inset-bottom))';
// Stable empty layers, so the map is not rebuilt on every render.
const NO_STOPS = [];
const NO_SHAPE = [];

// Zoom tracks the reported accuracy: the tighter the fix, the closer the view.
function zoomForAccuracy(accuracy) {
  if (!Number.isFinite(accuracy)) return 15;
  if (accuracy <= 12) return 18;
  if (accuracy <= 25) return 17;
  if (accuracy <= 60) return 16;
  return 14;
}

// Room for the floating controls so the whole journey stays visible.
function fitPadding() {
  return typeof window !== 'undefined' && window.innerWidth >= 768
    ? { top: 72, right: 104, bottom: 96, left: 72 }
    : { top: 64, right: 64, bottom: 128, left: 64 };
}

function svgIcon(maps, svg, size) {
  return {
    url: `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`,
    scaledSize: new maps.Size(size, size),
    anchor: new maps.Point(size / 2, size / 2),
  };
}

// Google-Maps style arrow for the rider: a full arrowhead when the compass or
// GPS reports a heading, a plain blue dot when nothing is known yet.
function userIcon(maps, heading) {
  const body = Number.isFinite(heading)
    ? `<g transform="rotate(${Math.round(heading)} 24 24)"><path d="M24 3 L34 32 L24 26 L14 32 Z" fill="#2563eb" stroke="#ffffff" stroke-width="3" stroke-linejoin="round"/></g>`
    : `<circle cx="24" cy="24" r="9" fill="#2563eb" stroke="#ffffff" stroke-width="4"/><circle cx="24" cy="24" r="3" fill="#ffffff"/>`;
  return svgIcon(
    maps,
    `<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 48 48">${body}</svg>`,
    48
  );
}

function pinIcon(maps, color) {
  return svgIcon(
    maps,
    `<svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 28 28"><circle cx="14" cy="14" r="10" fill="${color}" stroke="#ffffff" stroke-width="3"/></svg>`,
    28
  );
}

function stopIcon(maps) {
  return svgIcon(
    maps,
    `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16"><circle cx="8" cy="8" r="6" fill="#0ea5e9" stroke="#ffffff" stroke-width="2.5"/></svg>`,
    16
  );
}

// A live Edmonton bus: an arrow turned to the bearing it reports and filled with
// its route colour, so direction and route read at a glance. A bus that has not
// reported for 30 seconds is drawn faded instead.
function busIconFor(maps, cache, vehicle, dim) {
  const color = vehicle?.route_color || '#0f766e';
  const bearing = Number.isFinite(vehicle?.bearing) ? vehicle.bearing : 0;
  const bucket = (Math.round((((bearing % 360) + 360) % 360) / 5) * 5) % 360;
  const key = `${color}|${dim ? 1 : 0}|${bucket}`;
  const cached = cache.get(key);
  if (cached) return cached;

  const icon = {
    path: maps.SymbolPath.FORWARD_CLOSED_ARROW,
    scale: dim ? 3.2 : 4.2,
    fillColor: color,
    fillOpacity: dim ? 0.4 : 1,
    strokeColor: '#ffffff',
    strokeWeight: dim ? 1 : 1.6,
    rotation: bucket,
    anchor: new maps.Point(0, 2),
  };
  cache.set(key, icon);
  return icon;
}

// The bus being ridden: the route's own colour, the bus glyph, and a pointer
// turned the way it is travelling down the street.
function focusBusIcon(maps, cache, vehicle, bearing, dim) {
  const color = vehicle?.route_color || '#0f766e';
  const turn = Number.isFinite(bearing) ? bearing : Number.isFinite(vehicle?.bearing) ? vehicle.bearing : 0;
  const bucket = (Math.round((((turn % 360) + 360) % 360) / 10) * 10) % 360;
  const key = `ride|${color}|${bucket}|${dim ? 1 : 0}`;
  const cached = cache.get(key);
  if (cached) return cached;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 48 48">
    <g transform="rotate(${bucket} 24 24)"><path d="M24 2 L29.5 10 L18.5 10 Z" fill="#ffffff" stroke="#1f2937" stroke-width="1.4" stroke-linejoin="round"/></g>
    <circle cx="24" cy="24" r="15" fill="${color}" fill-opacity="${dim ? 0.5 : 1}" stroke="#ffffff" stroke-width="3"/>
    <g transform="translate(15.5 15.5)" fill="none" stroke="#ffffff" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
      <rect x="0" y="1" width="17" height="11" rx="3"/>
      <path d="M1 8 H16"/>
      <path d="M4 12 v2 M13 12 v2"/>
    </g>
  </svg>`;
  const icon = {
    url: `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`,
    scaledSize: new maps.Size(48, 48),
    anchor: new maps.Point(24, 24),
  };
  cache.set(key, icon);
  return icon;
}

// Google Maps surface with live location, accuracy radius and touch-friendly controls.
export default function SmartMap({
  userPosition,
  accuracy,
  heading,
  tilt,
  startCoords,
  endCoords,
  routePath,
  routeLegs,
  nearbyStops = [],
  busStations = [],
  liveVehicles = [],
  focusVehicle = null,
  vehicleFollow = false,
  indexStops = NO_STOPS,
  routeShape = NO_SHAPE,
  busPath = NO_SHAPE,
  smoothBus = false,
  showStops,
  stopsPinned,
  stopsLoading,
  onToggleStops,
  onZoomChange,
  onPickDestination,
  onStopSelect,
  onPinSelect,
  onVehicleSelect,
  focus,
  onLocate,
  locating,
  navigating,
  needsCompass,
  onEnableCompass,
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const mapsRef = useRef(null);
  const overlays = useRef({ user: null, accuracy: null, route: null, routeLines: [], routeStops: [], points: [] });
  // Live buses are moved, never redrawn, so a refresh does not make them blink.
  const busMarkers = useRef(new Map());
  const busIcons = useRef(new Map());
  // The stops layer and the drawn route shape.
  const stopsLayer = useRef(null);
  const routeShapeLine = useRef(null);
  // The road the followed bus drives, measured, plus the frame loop that glides
  // its marker along that road between reports.
  const pathRef = useRef(null);
  const rafRef = useRef(null);
  const followRef = useRef(false);
  followRef.current = vehicleFollow;
  // Follow me keeps the rider in view until they take the map by hand.
  const handlers = useRef({ onPickDestination, onStopSelect, onPinSelect, onVehicleSelect, onZoomChange });
  handlers.current = { onPickDestination, onStopSelect, onPinSelect, onVehicleSelect, onZoomChange };

  // The followed ride's road, measured once per journey.
  const pathMetrics = useMemo(() => buildPath(busPath), [busPath]);
  useEffect(() => {
    pathRef.current = pathMetrics;
  }, [pathMetrics]);

  // Glide the marker from where it was drawn to the new reported point, along the
  // road between them: no jumps, and it turns as the street turns.
  const glideBus = useCallback((maps, marker, vehicle, from, to, dim) => {
    const path = pathRef.current;
    if (!path) return;
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    const place = (metres) => {
      const point = pointAlong(path, metres);
      if (!point) return;
      marker.setPosition({ lat: point.lat, lng: point.lng });
      marker.setIcon(focusBusIcon(maps, busIcons.current, vehicle, point.bearing, dim));
      if (followRef.current && mapRef.current) mapRef.current.setCenter({ lat: point.lat, lng: point.lng });
    };
    if (Math.abs(to - from) < 1) {
      place(to);
      return;
    }
    const startedAt = performance.now();
    const duration = 1600;
    const step = (now) => {
      const t = Math.min(1, (now - startedAt) / duration);
      const eased = t < 0.5 ? 2 * t * t : 1 - ((-2 * t + 2) ** 2) / 2;
      place(from + (to - from) * eased);
      rafRef.current = t < 1 ? requestAnimationFrame(step) : null;
    };
    rafRef.current = requestAnimationFrame(step);
  }, []);

  useEffect(
    () => () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    },
    []
  );

  const [ready, setReady] = useState(false);
  const [failure, setFailure] = useState(null);
  // The editor's preview host is never in the key's allowed websites, so Google
  // can only refuse it: that host starts on the keyless map straight away.
  const keylessHost =
    typeof window !== 'undefined' && window.location.hostname.includes('preview-sandbox');
  const [mapType, setMapType] = useState('roadmap');
  const [centred, setCentred] = useState(false);
  const [follow, setFollow] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const autoRetried = useRef(false);

  // A rejected key or referrer would otherwise leave Google's own error panel on screen.
  useEffect(() => onMapsAuthFailure(() => setFailure('auth-failed')), []);

  useEffect(() => {
    if (keylessHost) return undefined;
    let alive = true;
    loadGoogleMaps()
      .then((maps) => {
        if (!alive) return;
        mapsRef.current = maps;
        setReady(true);
      })
      .catch((error) => {
        if (!alive) return;
        const kind = ['missing-key', 'auth-failed'].includes(error?.message) ? error.message : 'load-failed';
        // A slow phone connection often trips the first attempt, so try once more
        // on our own before asking the rider to tap anything.
        if (kind === 'load-failed' && !autoRetried.current) {
          autoRetried.current = true;
          setTimeout(() => {
            if (alive) setAttempt((n) => n + 1);
          }, 1500);
          return;
        }
        // Keep a key rejection reported by Google itself rather than downgrading it.
        setFailure((current) => current || kind);
      });
    return () => {
      alive = false;
    };
  }, [attempt]);

  // If Google has not delivered a map in time, the keyless view takes over, so
  // the rider is never left on a spinner.
  useEffect(() => {
    if (ready || failure || keylessHost) return undefined;
    const timer = setTimeout(() => setFailure((current) => current || 'load-failed'), 10000);
    return () => clearTimeout(timer);
  }, [ready, failure, keylessHost]);

  const retry = () => {
    if (containerRef.current) containerRef.current.innerHTML = '';
    overlays.current = { user: null, accuracy: null, route: null, routeLines: [], routeStops: [], points: [] };
    busMarkers.current.clear();
    busIcons.current.clear();
    stopsLayer.current = null;
    routeShapeLine.current = null;
    mapRef.current = null;
    mapsRef.current = null;
    autoRetried.current = false;
    setReady(false);
    setFailure(null);
    setCentred(false);
    setAttempt((n) => n + 1);
  };

  useEffect(() => {
    if (!ready || !containerRef.current || mapRef.current) return;
    const maps = mapsRef.current;
    let cancelled = false;
    let tries = 0;
    let settleTimer = null;

    // On a phone the page can still be laying out when the API resolves. A map
    // built inside a 0×0 box paints grey and never recovers, so wait for real
    // size (about 1s at most) before handing the element to Google.
    const build = () => {
      if (cancelled || mapRef.current) return;
      const container = containerRef.current;
      if (!container) return;
      if ((container.clientWidth === 0 || container.clientHeight === 0) && tries < 40) {
        tries += 1;
        requestAnimationFrame(build);
        return;
      }

      // The map opens on the rider, or on their saved start point, never on the
      // whole city: the view is always the person's own neighbourhood.
      const anchor = userPosition || (startCoords ? { lat: startCoords[0], lng: startCoords[1] } : null);

      // One finger pans the map everywhere, phone included.
      const map = new maps.Map(container, {
        center: anchor || FALLBACK_CENTER,
        zoom: anchor ? 15 : 12,
        disableDefaultUI: true,
        gestureHandling: 'greedy',
        clickableIcons: false,
        mapTypeId: 'roadmap',
        styles:
          typeof document !== 'undefined' && document.documentElement.classList.contains('dark')
            ? DARK_STYLE
            : undefined,
        keyboardShortcuts: false,
      });
      mapRef.current = map;

      map.addListener('click', (event) => {
        handlers.current.onPickDestination?.({ lat: event.latLng.lat(), lng: event.latLng.lng() });
      });

      // Taking the map by hand ends the follow, until they tap follow again.
      map.addListener('dragstart', () => {
        setFollow(false);
      });

      // The planner decides what to draw at city zoom and what to draw close in.
      map.addListener('zoom_changed', () => handlers.current.onZoomChange?.(map.getZoom()));
      handlers.current.onZoomChange?.(map.getZoom());

      // Let Google measure the canvas once the layout has settled.
      settleTimer = setTimeout(() => maps.event.trigger(map, 'resize'), 200);
    };

    build();

    // Mobile browser bars, rotation and the keyboard change the canvas size.
    const resize = () => {
      if (mapRef.current) maps.event.trigger(mapRef.current, 'resize');
    };
    window.addEventListener('resize', resize);
    window.visualViewport?.addEventListener('resize', resize);
    return () => {
      cancelled = true;
      if (settleTimer) clearTimeout(settleTimer);
      window.removeEventListener('resize', resize);
      window.visualViewport?.removeEventListener('resize', resize);
      if (mapRef.current) maps.event.clearInstanceListeners(mapRef.current);
      mapRef.current = null;
    };
  }, [ready]);

  useEffect(() => {
    if (ready) mapRef.current?.setMapTypeId(mapType);
  }, [mapType, ready]);

  // Blue dot + accuracy radius.
  useEffect(() => {
    if (!ready || !mapRef.current || !userPosition) return;
    const maps = mapsRef.current;
    const map = mapRef.current;
    const radius = Number.isFinite(accuracy) ? Math.max(accuracy, 5) : 0;

    if (!overlays.current.user) {
      overlays.current.user = new maps.Marker({
        map,
        position: userPosition,
        icon: userIcon(maps, heading),
        zIndex: 999,
        clickable: false,
      });
      overlays.current.accuracy = new maps.Circle({
        map,
        center: userPosition,
        radius,
        fillColor: '#2563eb',
        fillOpacity: 0.15,
        strokeColor: '#2563eb',
        strokeOpacity: 0.35,
        strokeWeight: 1,
        clickable: false,
      });
    } else {
      overlays.current.user.setPosition(userPosition);
      overlays.current.user.setIcon(userIcon(maps, heading));
      overlays.current.accuracy.setCenter(userPosition);
      overlays.current.accuracy.setRadius(radius);
    }
    overlays.current.accuracy.setVisible(radius > 0);
  }, [ready, userPosition?.lat, userPosition?.lng, accuracy, heading]);

  // Centre once on the first real fix, or on the saved start point, and then stay
  // put: the rider keeps their bearings from the direction arrow instead of the
  // map chasing them.
  useEffect(() => {
    if (!ready || !mapRef.current || centred) return;
    const anchor = userPosition || (startCoords ? { lat: startCoords[0], lng: startCoords[1] } : null);
    if (!anchor) return;
    mapRef.current.setCenter(anchor);
    mapRef.current.setZoom(userPosition ? zoomForAccuracy(accuracy) : 15);
    setCentred(true);
  }, [ready, userPosition?.lat, userPosition?.lng, startCoords?.join(','), centred]);

  // Start, destination, transit stops and bus stations. Every pin answers a tap
  // with its own details, so the map itself is a way to explore.
  useEffect(() => {
    if (!ready || !mapRef.current) return;
    const maps = mapsRef.current;
    const map = mapRef.current;
    overlays.current.points.forEach((marker) => marker.setMap(null));
    const points = [];

    if (startCoords) {
      const marker = new maps.Marker({ map, position: { lat: startCoords[0], lng: startCoords[1] }, icon: pinIcon(maps, '#2563eb'), title: 'Start' });
      marker.addListener('click', () => handlers.current.onPinSelect?.({ type: 'start', name: 'Starting point', lat: startCoords[0], lng: startCoords[1] }));
      points.push(marker);
    }
    if (endCoords) {
      const marker = new maps.Marker({ map, position: { lat: endCoords[0], lng: endCoords[1] }, icon: pinIcon(maps, '#ef4444'), title: 'Destination' });
      marker.addListener('click', () => handlers.current.onPinSelect?.({ type: 'destination', name: 'Your destination', lat: endCoords[0], lng: endCoords[1] }));
      points.push(marker);
    }

    // The nearby list is only drawn when the full network layer is not in use.
    if (showStops && indexStops.length === 0) {
      nearbyStops
        .filter((stop) => Number.isFinite(stop.lat) && Number.isFinite(stop.lng))
        .slice(0, 80)
        .forEach((stop) => {
          const marker = new maps.Marker({ map, position: { lat: stop.lat, lng: stop.lng }, icon: stopIcon(maps), title: stop.name });
          marker.addListener('click', () => {
            handlers.current.onPinSelect?.({ type: 'stop', name: stop.name, lat: stop.lat, lng: stop.lng, stop });
          });
          points.push(marker);
        });
    }

    busStations
      .filter((station) => Number.isFinite(station.lat) && Number.isFinite(station.lng))
      .forEach((station) => {
        const marker = new maps.Marker({ map, position: { lat: station.lat, lng: station.lng }, icon: pinIcon(maps, '#f59e0b'), title: station.name });
        marker.addListener('click', () => handlers.current.onPinSelect?.({ type: 'station', name: station.name, lat: station.lat, lng: station.lng }));
        points.push(marker);
      });

    overlays.current.points = points;
  }, [ready, startCoords?.join(','), endCoords?.join(','), showStops, nearbyStops, busStations, indexStops.length]);

  // Live Edmonton buses: one marker per vehicle, turned to its bearing, moved on
  // every refresh and removed as soon as the feed stops reporting it.
  useEffect(() => {
    if (!ready || !mapRef.current) return;
    const maps = mapsRef.current;
    const map = mapRef.current;
    const seen = new Set();
    // The bus on the journey being followed is always drawn, even when it sits
    // outside the radius the rest of the layer is limited to.
    const list = focusVehicle
      ? [focusVehicle, ...(liveVehicles || []).filter((vehicle) => busKey(vehicle) !== busKey(focusVehicle))]
      : liveVehicles || [];

    list.forEach((vehicle) => {
      if (!Number.isFinite(vehicle?.latitude) || !Number.isFinite(vehicle?.longitude)) return;
      const key = busKey(vehicle);
      seen.add(key);
      const dim = isDim(vehicle);
      const icon = busIconFor(maps, busIcons.current, vehicle, dim);
      const title = shortLabel(vehicle);
      // The report is placed on the road the ride drives, but only while it is
      // genuinely on that road: a detour is drawn where the bus really is.
      const ridePath = smoothBus ? pathRef.current : null;
      const isFocus = Boolean(focusVehicle) && busKey(focusVehicle) === key;
      const along =
        ridePath && isFocus ? distanceAlong(ridePath, { lat: vehicle.latitude, lng: vehicle.longitude }) : null;
      const projected = along === null ? null : pointAlong(ridePath, along);
      const riding =
        projected !== null &&
        distanceMeters({ lat: vehicle.latitude, lng: vehicle.longitude }, projected) < 600;
      let marker = busMarkers.current.get(key);
      if (!marker) {
        marker = new maps.Marker({
          map,
          position: { lat: vehicle.latitude, lng: vehicle.longitude },
          icon,
          zIndex: dim ? 40 : 60,
          title,
        });
        marker.addListener('click', () => handlers.current.onVehicleSelect?.(marker.currentVehicle));
        busMarkers.current.set(key, marker);
      }

      if (riding) {
        // The marker moves along the road rather than across the blocks in
        // between, gliding from where it was last drawn to the new report.
        const target = along;
        const from = Number.isFinite(marker.rideAlong) ? marker.rideAlong : target;
        marker.rideAlong = target;
        marker.setZIndex(80);
        marker.setTitle(title);
        glideBus(maps, marker, vehicle, from, target, dim);
      } else {
        marker.rideAlong = null;
        marker.setPosition({ lat: vehicle.latitude, lng: vehicle.longitude });
        marker.setIcon(icon);
        marker.setZIndex(dim ? 40 : 60);
        marker.setTitle(title);
      }
      marker.currentVehicle = vehicle;
    });

    busMarkers.current.forEach((marker, key) => {
      if (seen.has(key)) return;
      marker.setMap(null);
      busMarkers.current.delete(key);
    });
  }, [ready, liveVehicles, focusVehicle, smoothBus, pathMetrics, glideBus]);

  // Every stop in the network, drawn from the schedule index. One data layer
  // holds thousands of points without thousands of overlays.
  useEffect(() => {
    if (!ready || !mapRef.current) return;
    if (stopsLayer.current) {
      stopsLayer.current.setMap(null);
      stopsLayer.current = null;
    }
    if (!showStops || !indexStops.length) return;

    const maps = mapsRef.current;
    const layer = new maps.Data({ map: mapRef.current });
    layer.addGeoJson({
      type: 'FeatureCollection',
      features: indexStops
        .filter((stop) => Number.isFinite(stop.lat) && Number.isFinite(stop.lng))
        .map((stop) => ({
          type: 'Feature',
          geometry: { type: 'Point', coordinates: [stop.lng, stop.lat] },
          properties: { name: stop.name || 'Transit stop' },
        })),
    });
    layer.setStyle({
      icon: {
        path: maps.SymbolPath.CIRCLE,
        scale: 3,
        fillColor: '#0ea5e9',
        fillOpacity: 0.9,
        strokeColor: '#ffffff',
        strokeWeight: 1,
      },
    });
    layer.addListener('click', (event) => {
      const point = event.feature.getGeometry().get();
      handlers.current.onPinSelect?.({
        type: 'stop',
        name: event.feature.getProperty('name') || 'Transit stop',
        lat: point.lat(),
        lng: point.lng(),
      });
    });
    stopsLayer.current = layer;
  }, [ready, showStops, indexStops]);

  // A route chosen from an alert chip: its stop sequence, in order, framed in full.
  useEffect(() => {
    if (!ready || !mapRef.current) return;
    if (routeShapeLine.current) {
      routeShapeLine.current.setMap(null);
      routeShapeLine.current = null;
    }
    if (!routeShape || routeShape.length < 2) return;

    const maps = mapsRef.current;
    const map = mapRef.current;
    const path = routeShape.map(([lat, lng]) => ({ lat, lng }));
    routeShapeLine.current = new maps.Polyline({
      map,
      path,
      strokeColor: '#7c3aed',
      strokeWeight: 5,
      strokeOpacity: 0.9,
      zIndex: 30,
    });
    const bounds = new maps.LatLngBounds();
    path.forEach((point) => bounds.extend(point));
    map.fitBounds(bounds, fitPadding());
    setCentred(true);
  }, [ready, routeShape]);

  // A city chosen from the sidebar moves the map there, and the view stays put
  // instead of snapping back to the GPS fix.
  useEffect(() => {
    if (!ready || !mapRef.current || !focus) return;
    mapRef.current.panTo({ lat: focus.lat, lng: focus.lng });
    mapRef.current.setZoom(focus.zoom || 12);
    setFollow(false);
    setCentred(true);
  }, [ready, focus?.id]);

  // Planned journey: every leg in its own style, its stops, framed in full.
  useEffect(() => {
    if (!ready || !mapRef.current) return;
    const maps = mapsRef.current;
    const map = mapRef.current;

    overlays.current.route?.setMap(null);
    overlays.current.route = null;
    (overlays.current.routeLines || []).forEach((line) => line.setMap(null));
    (overlays.current.routeStops || []).forEach((marker) => marker.setMap(null));
    overlays.current.routeLines = [];
    overlays.current.routeStops = [];

    const bounds = new maps.LatLngBounds();
    const legs = (routeLegs || []).filter((leg) => Array.isArray(leg.path) && leg.path.length > 1);

    if (legs.length > 0) {
      legs.forEach((leg) => {
        const walking = leg.kind === 'walk' || leg.kind === 'bike';
        const path = leg.path.map(([lat, lng]) => ({ lat, lng }));
        path.forEach((point) => bounds.extend(point));

        overlays.current.routeLines.push(
          new maps.Polyline({
            map,
            path,
            strokeColor: walking ? '#5f6368' : leg.color || '#1a73e8',
            strokeOpacity: walking ? 0 : 0.95,
            strokeWeight: walking ? 4 : 6,
            zIndex: walking ? 1 : 2,
            icons: walking
              ? [{ icon: { path: 'M 0,-1 0,1', strokeOpacity: 0.9, strokeColor: '#5f6368', scale: 3 }, offset: '0', repeat: '12px' }]
              : [],
          })
        );

        if (walking) return;
        (leg.intermediate_stops || []).slice(0, 40).forEach((stop) => {
          if (!Number.isFinite(stop.lat) || !Number.isFinite(stop.lng)) return;
          overlays.current.routeStops.push(
            new maps.Marker({ map, position: { lat: stop.lat, lng: stop.lng }, icon: stopIcon(maps), title: stop.name, zIndex: 3 })
          );
        });
      });

      map.fitBounds(bounds, fitPadding());
      return;
    }

    if (!routePath || routePath.length < 2) return;
    const path = routePath.map(([lat, lng]) => ({ lat, lng }));
    overlays.current.route = new maps.Polyline({ map, path, strokeColor: '#2563eb', strokeWeight: 5, strokeOpacity: 0.9 });
    path.forEach((point) => bounds.extend(point));
    map.fitBounds(bounds, fitPadding());
  }, [ready, routeLegs, routePath]);

  // Starting navigation frames the rider up close and switches follow on.
  useEffect(() => {
    if (!ready || !mapRef.current || !navigating) return;
    setFollow(true);
    if (userPosition) {
      mapRef.current.setCenter(userPosition);
      mapRef.current.setZoom(zoomForAccuracy(accuracy));
    }
  }, [navigating]);

  // Follow me: the map keeps the rider in view as they move along the journey.
  // While a journey is being followed, the bus is what the view holds on to.
  useEffect(() => {
    if (!ready || !follow || vehicleFollow || !userPosition || !mapRef.current) return;
    mapRef.current.panTo(userPosition);
  }, [ready, follow, vehicleFollow, userPosition?.lat, userPosition?.lng]);

  // Follow mode on a journey: the map stays locked to the bus as it reports.
  useEffect(() => {
    if (!ready || !mapRef.current || !vehicleFollow) return;
    mapRef.current.setZoom(16);
  }, [ready, vehicleFollow]);

  useEffect(() => {
    if (!ready || !mapRef.current || !vehicleFollow || !focusVehicle) return;
    // While the bus glides along its road, the glide itself keeps the camera on
    // it: panning here too would fight that motion.
    if (pathRef.current) return;
    if (!Number.isFinite(focusVehicle.latitude) || !Number.isFinite(focusVehicle.longitude)) return;
    mapRef.current.panTo({ lat: focusVehicle.latitude, lng: focusVehicle.longitude });
  }, [ready, vehicleFollow, focusVehicle?.latitude, focusVehicle?.longitude]);

  // Recentring falls back to the saved start point when there is no live fix.
  const recentre = () => {
    const anchor = userPosition || (startCoords ? { lat: startCoords[0], lng: startCoords[1] } : null);
    if (anchor) {
      mapRef.current?.panTo(anchor);
      mapRef.current?.setZoom(userPosition ? zoomForAccuracy(accuracy) : 15);
    }
    setFollow(true);
    if (!userPosition || !Number.isFinite(accuracy) || accuracy > 50) onLocate?.();
  };

  const destination = endCoords ? { lat: endCoords[0], lng: endCoords[1] } : null;
  const destinationBearing = userPosition && destination ? bearingBetween(userPosition, destination) : null;
  const destinationDistance = userPosition && destination ? distanceMeters(userPosition, destination) : null;

  return (
    <div className="relative h-full min-h-[280px] w-full overflow-hidden bg-muted">
      <div ref={containerRef} className="absolute inset-0" aria-label="Transit map" />

      {!failure && !keylessHost && !ready && (
        <div className="absolute inset-0 flex items-center justify-center bg-muted p-4">
          <div className="flex flex-col items-center gap-2">
            <Loader2 className="h-5 w-5 animate-spin text-primary" />
            <p className="text-[11px] font-medium text-muted-foreground">Loading Google Maps…</p>
          </div>
        </div>
      )}

      {/* Google refused the key on this address: the same map, on OpenStreetMap. */}
      {(failure || keylessHost) && (
        <>
          <MapBoundary>
            <LeafletMap
              userPosition={userPosition}
              accuracy={accuracy}
              heading={heading}
              startCoords={startCoords}
              endCoords={endCoords}
              routePath={routePath}
              routeLegs={routeLegs}
              nearbyStops={nearbyStops}
              indexStops={indexStops}
              liveVehicles={liveVehicles}
              focusVehicle={focusVehicle}
              vehicleFollow={vehicleFollow}
              showStops={showStops}
              stopsPinned={stopsPinned}
              stopsLoading={stopsLoading}
              onToggleStops={onToggleStops}
              onZoomChange={onZoomChange}
              onPickDestination={onPickDestination}
              onPinSelect={onPinSelect}
              onVehicleSelect={onVehicleSelect}
              onLocate={onLocate}
              locating={locating}
            />
          </MapBoundary>
          {!keylessHost && (
            <button
              onClick={retry}
              className="absolute bottom-4 left-3 z-[3] rounded-xl border border-border/60 bg-card/95 px-3 py-1.5 text-[10px] font-semibold text-primary shadow"
            >
              Try Google Maps again
            </button>
          )}
        </>
      )}

      {ready && (
        <>
          {!navigating && (
            <DirectionArrow
              bearing={destinationBearing}
              heading={heading}
              distance={destinationDistance}
            />
          )}

          <div className="absolute right-3 top-3 z-10 flex flex-col gap-1 rounded-xl border border-border/60 bg-card/95 p-1 shadow-lg backdrop-blur">
            {MAP_TYPES.map((type) => (
              <button
                key={type.id}
                onClick={() => setMapType(type.id)}
                className={cn(
                  'flex min-h-[38px] items-center gap-1.5 rounded-lg px-2.5 py-2 text-[11px] font-semibold transition-colors',
                  mapType === type.id
                    ? 'bg-primary text-primary-foreground'
                    : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                )}
              >
                <type.icon className="h-3.5 w-3.5" />
                {type.label}
              </button>
            ))}
          </div>

          <div className="absolute right-3 z-10 flex flex-col items-end gap-2" style={{ bottom: SAFE_BOTTOM }}>
            <button
              onClick={() => setFollow((on) => !on)}
              aria-pressed={follow}
              aria-label={follow ? 'Turn follow me off' : 'Turn follow me on'}
              title={follow ? 'Following your location' : 'Follow me'}
              className={cn(
                'flex h-12 w-12 items-center justify-center rounded-full shadow-xl transition-all active:scale-95',
                follow
                  ? 'bg-primary text-primary-foreground ring-4 ring-primary/25'
                  : 'border border-border/60 bg-card/95 text-foreground hover:bg-card'
              )}
            >
              <Navigation className={cn('h-5 w-5', follow && 'fill-current')} />
            </button>
            <button
              onClick={recentre}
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
            {stopsLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Bus className="h-3.5 w-3.5" />}
            {stopsPinned ? 'Hide stops' : 'Transit stops'}
          </button>
        </>
      )}
    </div>
  );
}