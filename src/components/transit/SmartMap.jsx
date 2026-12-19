import { useEffect, useRef, useState } from 'react';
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
import OsmMap from '@/components/transit/OsmMap';
import { busKey, isDim, shortLabel } from '@/lib/etsLive';
import { metersBetween, pathLength, pointAlong, roadPath } from '@/lib/busMotion';
import { isValidLatLng, validPath } from '@/lib/mapGuards';

const MAP_TYPES = [
  { id: 'roadmap', label: 'Map', icon: MapIcon },
  { id: 'satellite', label: 'Satellite', icon: Satellite },
  { id: 'hybrid', label: 'Hybrid', icon: Layers },
  { id: 'terrain', label: 'Terrain', icon: Mountain },
];

const FALLBACK_CENTER = { lat: 53.5461, lng: -113.4938 };
const SAFE_BOTTOM = 'calc(1rem + env(safe-area-inset-bottom))';
// Stable empty layers, so the map is not rebuilt on every render.
const NO_STOPS = [];
const NO_SHAPE = [];
const BUS_ICON_SIZE = 36;
// A report that barely moved is a parked bus, not travel worth animating.
const BUS_MIN_MOVE_M = 6;
// A gap this large is a missed update, so the marker snaps to the report.
const BUS_SNAP_M = 600;
const BUS_ANIM_MIN_MS = 5000;
const BUS_ANIM_MAX_MS = 32000;
// Markers are redrawn at 30 frames a second, which is smooth and light.
const BUS_FRAME_MS = 33;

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

// A live Edmonton bus seen from above: its route colour fills the body, white
// windows read as a bus at a glance, and the whole glyph turns to the way it is
// driving. A bus that has not reported for 30 seconds is drawn faded instead.
function busGlyphIcon(maps, cache, color, dim, rotation) {
  const bucket = (Math.round((((rotation % 360) + 360) % 360) / 10) * 10) % 360;
  const key = `${color}|${dim ? 1 : 0}|${bucket}`;
  const cached = cache.get(key);
  if (cached) return cached;

  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="44" height="44" viewBox="0 0 44 44">` +
    `<g transform="rotate(${bucket} 22 22)" opacity="${dim ? 0.45 : 1}">` +
    `<rect x="13.5" y="7.5" width="17" height="31" rx="6.5" fill="rgba(0,0,0,0.22)"/>` +
    `<rect x="13.5" y="6" width="17" height="31" rx="6.5" fill="${color}" stroke="#ffffff" stroke-width="2.2"/>` +
    `<rect x="16.5" y="9" width="11" height="6" rx="2" fill="#ffffff" opacity="0.95"/>` +
    `<rect x="17.5" y="18.5" width="9" height="2.6" rx="1.3" fill="#ffffff" opacity="0.5"/>` +
    `<rect x="17" y="29.5" width="10" height="4.5" rx="1.8" fill="#ffffff" opacity="0.8"/>` +
    `</g></svg>`;

  const icon = svgIcon(maps, svg, BUS_ICON_SIZE);
  cache.set(key, icon);
  return icon;
}

// Buses on the same route sitting together: one pill with the route number and a
// small count, so a busy stop reads as "907 · 3" instead of three stacked glyphs.
function clusterIcon(maps, cache, color, dim, label, count) {
  const key = `cluster|${color}|${dim ? 1 : 0}|${label}|${count}`;
  const cached = cache.get(key);
  if (cached) return cached;

  const safeLabel = String(label || 'Bus').replace(/[<>&"']/g, '');
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 48 48">` +
    `<g opacity="${dim ? 0.45 : 1}">` +
    `<rect x="3" y="15" width="31" height="22" rx="10" fill="rgba(0,0,0,0.22)"/>` +
    `<rect x="3" y="13" width="31" height="22" rx="10" fill="${color}" stroke="#ffffff" stroke-width="2.2"/>` +
    `<text x="18.5" y="28.5" text-anchor="middle" font-family="Inter,Helvetica,Arial,sans-serif" font-size="13" font-weight="700" fill="#ffffff">${safeLabel}</text>` +
    `<circle cx="36" cy="14" r="9" fill="#111827" stroke="#ffffff" stroke-width="2.2"/>` +
    `<text x="36" y="18" text-anchor="middle" font-family="Inter,Helvetica,Arial,sans-serif" font-size="11" font-weight="700" fill="#ffffff">${count}</text>` +
    `</g></svg>`;

  const icon = svgIcon(maps, svg, 44);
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
  busClusters = [],
  busShapes = {},
  indexStops = NO_STOPS,
  routeShape = NO_SHAPE,
  showStops,
  stopsPinned,
  stopsLoading,
  onToggleStops,
  onZoomChange,
  onPickDestination,
  onStopSelect,
  onPinSelect,
  onVehicleSelect,
  onClusterExpand,
  focus,
  onLocate,
  locating,
  navigating,
  tracking,
  followBusKey,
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
  // What each bus is travelling along right now, and the frame loop that moves it.
  const busMotion = useRef(new Map());
  const busFrame = useRef(0);
  const busLastFrame = useRef(0);
  // The stops layer and the drawn route shape.
  const stopsLayer = useRef(null);
  const routeShapeLine = useRef(null);
  // Follow me keeps the rider in view until they take the map by hand.
  const handlers = useRef({ onPickDestination, onStopSelect, onPinSelect, onVehicleSelect, onClusterExpand, onZoomChange });
  handlers.current = { onPickDestination, onStopSelect, onPinSelect, onVehicleSelect, onClusterExpand, onZoomChange };

  const [ready, setReady] = useState(false);
  const [failure, setFailure] = useState(null);
  const [mapType, setMapType] = useState('roadmap');
  const [centred, setCentred] = useState(false);
  const [follow, setFollow] = useState(false);
  // Read inside the bus frame loop, so following keeps working without a render.
  const followRef = useRef(false);
  const followBusRef = useRef(null);
  const lastPanAt = useRef(0);
  followRef.current = follow;
  followBusRef.current = followBusKey || null;


  // A rejected key or referrer would otherwise leave Google's own error panel on screen.
  useEffect(() => onMapsAuthFailure(() => setFailure('auth-failed')), []);

  // The bus frame loop must stop with the map, or it keeps waking the device.
  useEffect(
    () => () => {
      if (busFrame.current) cancelAnimationFrame(busFrame.current);
      busFrame.current = 0;
    },
    []
  );

  useEffect(() => {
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
        // Keep a key rejection reported by Google itself rather than downgrading it.
        setFailure((current) => current || kind);
      });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (!ready || !containerRef.current || mapRef.current) return;
    const maps = mapsRef.current;
    let cancelled = false;
    let tries = 0;
    let settleTimer = null;
    let probeTimer = null;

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
      let map;
      try {
        map = new maps.Map(container, {
          center: anchor || FALLBACK_CENTER,
          zoom: anchor ? 15 : 12,
          disableDefaultUI: true,
          gestureHandling: 'greedy',
          clickableIcons: false,
          mapTypeId: 'roadmap',
          keyboardShortcuts: false,
        });
      } catch (_error) {
        // Google accepted the script but will not draw: the OpenStreetMap map
        // takes over instead of leaving an empty box.
        setFailure((current) => current || 'load-failed');
        return;
      }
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

      // Google can accept the key and still refuse to draw, without raising an
      // error: an exhausted key quota looks exactly like that. If not one street
      // tile has arrived shortly after the map is built, OpenStreetMap takes over.
      probeTimer = setTimeout(() => {
        if (cancelled || !container) return;
        const tiles = container.querySelectorAll('img[src*="maps/vt"]');
        if (tiles.length === 0) setFailure((current) => current || 'load-failed');
      }, 1800);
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
      if (probeTimer) clearTimeout(probeTimer);
      window.removeEventListener('resize', resize);
      window.visualViewport?.removeEventListener('resize', resize);
      if (mapRef.current) maps.event.clearInstanceListeners(mapRef.current);
      mapRef.current = null;
      // Buses belong to the map that drew them: a rebuilt map starts clean
      // instead of inheriting markers with no position.
      if (busFrame.current) cancelAnimationFrame(busFrame.current);
      busFrame.current = 0;
      busMarkers.current.forEach((marker) => marker.setMap(null));
      busMarkers.current.clear();
      busMotion.current.clear();
      lastPanAt.current = 0;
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
  // with its own details, so the map itself is a way to explore. A record whose
  // coordinate is missing or impossible is skipped, never drawn.
  useEffect(() => {
    if (!ready || !mapRef.current) return;
    try {
      const maps = mapsRef.current;
      const map = mapRef.current;
      overlays.current.points.forEach((marker) => marker.setMap(null));
      const points = [];

      if (startCoords && isValidLatLng(startCoords[0], startCoords[1])) {
        const marker = new maps.Marker({ map, position: { lat: startCoords[0], lng: startCoords[1] }, icon: pinIcon(maps, '#2563eb'), title: 'Start' });
        marker.addListener('click', () => handlers.current.onPinSelect?.({ type: 'start', name: 'Starting point', lat: startCoords[0], lng: startCoords[1] }));
        points.push(marker);
      }
      if (endCoords && isValidLatLng(endCoords[0], endCoords[1])) {
        const marker = new maps.Marker({ map, position: { lat: endCoords[0], lng: endCoords[1] }, icon: pinIcon(maps, '#ef4444'), title: 'Destination' });
        marker.addListener('click', () => handlers.current.onPinSelect?.({ type: 'destination', name: 'Your destination', lat: endCoords[0], lng: endCoords[1] }));
        points.push(marker);
      }

      // The nearby list is only drawn when the full network layer is not in use.
      if (showStops && indexStops.length === 0) {
        nearbyStops
          .filter((stop) => isValidLatLng(stop?.lat, stop?.lng))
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
        .filter((station) => isValidLatLng(station?.lat, station?.lng))
        .forEach((station) => {
          const marker = new maps.Marker({ map, position: { lat: station.lat, lng: station.lng }, icon: pinIcon(maps, '#f59e0b'), title: station.name });
          marker.addListener('click', () => handlers.current.onPinSelect?.({ type: 'station', name: station.name, lat: station.lat, lng: station.lng }));
          points.push(marker);
        });

      overlays.current.points = points;
    } catch (_error) {
      // One unusable pin must not unmount the map.
      console.warn('Transit map: a pin could not be drawn and was skipped.');
    }
  }, [ready, startCoords?.join(','), endCoords?.join(','), showStops, nearbyStops, busStations, indexStops.length]);

  // The glyph is redrawn only when its route colour, faded state, heading or
  // count changes, never on every frame.
  const drawBus = (marker, entry) => {
    const maps = mapsRef.current;
    if (!maps || !marker || !entry) return;
    marker.setIcon(
      entry.cluster
        ? clusterIcon(maps, busIcons.current, entry.color, entry.dim, entry.label, entry.count)
        : busGlyphIcon(maps, busIcons.current, entry.color, entry.dim, entry.rotation)
    );
  };

  // One frame loop for every bus: each one glides along the road between its last
  // two GPS reports and turns as the road turns, so nothing jumps on a refresh.
  const busTick = () => {
    busFrame.current = 0;
    const now = Date.now();
    if (now - busLastFrame.current < BUS_FRAME_MS) {
      busFrame.current = requestAnimationFrame(busTick);
      return;
    }
    busLastFrame.current = now;

    let moving = false;
    busMotion.current.forEach((entry) => {
      if (!entry.path) return;
      const progress = Math.min(1, (now - entry.startedAt) / Math.max(1, entry.duration));
      const point = pointAlong(entry.path, entry.length * progress);
      if (!point) {
        entry.path = null;
        return;
      }
      entry.marker.setPosition({ lat: point.lat, lng: point.lng });
      if (Number.isFinite(point.bearing)) {
        const bucket = (Math.round(point.bearing / 10) * 10) % 360;
        if (bucket !== entry.rotation) {
          entry.rotation = bucket;
          drawBus(entry.marker, entry);
        }
      }
      if (progress < 1) moving = true;
      else entry.path = null;
    });

    // Following a journey keeps the bus the rider is on in the middle of the
    // map, moving with it. A pan is a few times a second, not every frame, so a
    // finger on the map still wins.
    const followKey = followBusRef.current;
    if (followRef.current && followKey && mapRef.current && now - lastPanAt.current > 220) {
      const marker = busMarkers.current.get(followKey);
      const at = marker?.getPosition();
      if (at) {
        lastPanAt.current = now;
        mapRef.current.panTo(at);
      }
    }

    if (moving) busFrame.current = requestAnimationFrame(busTick);
  };

  // Where a bus has to travel next: along its route's road shape when one is
  // known, otherwise a straight line, timed to arrive as the next report lands.
  const planBus = (key, marker, target, vehicle, now) => {
    const entry = busMotion.current.get(key);
    if (!entry) return;
    const position = marker.getPosition();
    // A marker can come back without a position when the map was rebuilt
    // underneath it. That is not a move to animate: the bus is simply placed.
    if (!position) {
      entry.path = null;
      marker.setPosition(target);
      return;
    }
    const from = { lat: position.lat(), lng: position.lng() };
    const straight = metersBetween([from.lat, from.lng], [target.lat, target.lng]);
    if (straight < BUS_MIN_MOVE_M) {
      entry.path = null;
      marker.setPosition(target);
      return;
    }

    // A long jump between two reports, or a report that is already old, is a
    // position, not a journey: the marker is put where the bus was seen instead
    // of being animated across the map.
    if (straight > BUS_SNAP_M || isDim(vehicle)) {
      entry.path = null;
      marker.setPosition(target);
      if (Number.isFinite(vehicle?.bearing)) {
        entry.rotation = (Math.round(vehicle.bearing / 10) * 10) % 360;
        drawBus(marker, entry);
      }
      return;
    }

    const direction = vehicle?.direction === '1' ? 1 : vehicle?.direction === '0' ? 0 : null;
    const routeId = vehicle?.route_id;
    const shape =
      (routeId && busShapes[`${routeId}|${direction ?? 0}`]) ||
      (routeId && busShapes[`${routeId}|${direction === 0 ? 1 : 0}`]) ||
      null;
    const path = roadPath(shape, from, target) || [
      [from.lat, from.lng],
      [target.lat, target.lng],
    ];
    const length = pathLength(path);
    if (!(length > 0)) {
      entry.path = null;
      marker.setPosition(target);
      return;
    }

    const speed = Number.isFinite(vehicle?.speed) && vehicle.speed > 1 ? vehicle.speed : 8;
    entry.path = path;
    entry.length = length;
    entry.startedAt = now;
    entry.duration = Math.min(BUS_ANIM_MAX_MS, Math.max(BUS_ANIM_MIN_MS, (length / speed) * 1000));
  };

  // Live Edmonton buses: one marker per vehicle, or one counted marker where a
  // group on the same route and direction sits together. The individual buses
  // glide along their own road; a merged marker is simply placed. A report
  // without a real position is counted and skipped.
  useEffect(() => {
    if (!ready || !mapRef.current) return;
    let skipped = 0;
    try {
      const maps = mapsRef.current;
      const map = mapRef.current;
      const now = Date.now();
      const seen = new Set();

      (busClusters || []).forEach((cluster) => {
        const merged = Boolean(cluster?.merged) && cluster.count > 1;
        if (!isValidLatLng(cluster?.lat, cluster?.lng)) {
          skipped += 1;
          return;
        }
        const key = merged ? `cluster:${cluster.key}` : busKey(cluster.vehicle);
        seen.add(key);
        const dim = Boolean(cluster.dim);
        const color = cluster.color || '#0f766e';
        const label = cluster.label || 'Bus';
        const count = merged ? cluster.count : 1;
        const title = merged ? `${label} · ${count} buses here` : shortLabel(cluster.vehicle);
        const target = { lat: cluster.lat, lng: cluster.lng };
        let marker = busMarkers.current.get(key);

        if (!marker) {
          const rotation = merged
            ? 0
            : Number.isFinite(cluster.vehicle?.bearing)
              ? (Math.round(cluster.vehicle.bearing / 10) * 10) % 360
              : 0;
          marker = new maps.Marker({
            map,
            position: target,
            icon: merged
              ? clusterIcon(maps, busIcons.current, color, dim, label, count)
              : busGlyphIcon(maps, busIcons.current, color, dim, rotation),
            zIndex: dim ? 40 : 60,
            title,
          });
          // A merged marker is a question ("which buses?"): a tap moves one step
          // closer and separates the group into the buses it holds.
          marker.addListener('click', () => {
            const group = marker.currentCluster;
            if (group) {
              const currentMap = mapRef.current;
              if (currentMap) {
                currentMap.setZoom(Math.min(19, (currentMap.getZoom() || 15) + 1));
                setFollow(false);
              }
              handlers.current.onClusterExpand?.(group.key);
              return;
            }
            handlers.current.onVehicleSelect?.(marker.currentVehicle);
          });
          busMarkers.current.set(key, marker);
          busMotion.current.set(key, {
            marker,
            path: null,
            length: 0,
            startedAt: now,
            duration: 0,
            rotation,
            color,
            dim,
            cluster: merged,
            label,
            count,
          });
        } else {
          marker.setZIndex(dim ? 40 : 60);
          marker.setTitle(title);
          if (merged) {
            const current = busMotion.current.get(key);
            if (current) current.path = null;
            marker.setPosition(target);
          } else {
            planBus(key, marker, target, cluster.vehicle, now);
          }
        }

        const entry = busMotion.current.get(key);
        if (entry) {
          if (
            entry.dim !== dim ||
            entry.color !== color ||
            entry.cluster !== merged ||
            entry.count !== count ||
            entry.label !== label
          ) {
            entry.dim = dim;
            entry.color = color;
            entry.cluster = merged;
            entry.count = count;
            entry.label = label;
            drawBus(marker, entry);
          }
          entry.vehicle = cluster.vehicle;
        }
        marker.currentCluster = merged ? cluster : null;
        marker.currentVehicle = merged ? null : cluster.vehicle;
      });

      busMarkers.current.forEach((marker, key) => {
        if (seen.has(key)) return;
        marker.setMap(null);
        busMarkers.current.delete(key);
        busMotion.current.delete(key);
      });

      if (!busFrame.current && busMotion.current.size) {
        busFrame.current = requestAnimationFrame(busTick);
      }
    } catch (_error) {
      // A bus that cannot be placed leaves every other marker untouched.
      skipped += 1;
    }
    if (skipped > 0) {
      console.warn(`Transit map: skipped ${skipped} bus report(s) without a usable position.`);
    }
  }, [ready, busClusters, busShapes]);

  // Every stop in the network, drawn from the schedule index. One data layer
  // holds thousands of points without thousands of overlays.
  useEffect(() => {
    if (!ready || !mapRef.current) return;
    try {
      if (stopsLayer.current) {
        stopsLayer.current.setMap(null);
        stopsLayer.current = null;
      }
      if (!showStops || !indexStops.length) return;

      const maps = mapsRef.current;
      const features = indexStops
        .filter((stop) => isValidLatLng(stop?.lat, stop?.lng))
        .map((stop) => ({
          type: 'Feature',
          geometry: { type: 'Point', coordinates: [stop.lng, stop.lat] },
          properties: { name: stop.name || 'Transit stop' },
        }));
      if (!features.length) return;

      const layer = new maps.Data({ map: mapRef.current });
      layer.addGeoJson({ type: 'FeatureCollection', features });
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
    } catch (_error) {
      // Stops that cannot be drawn leave the map working, just without them.
      console.warn('Transit map: the stops layer could not be drawn.');
    }
  }, [ready, showStops, indexStops]);

  // A route chosen from an alert chip: its stop sequence, in order, framed in full.
  // Bad points are dropped, not the whole pattern, and a pattern with fewer than
  // two good points is not drawn at all.
  useEffect(() => {
    if (!ready || !mapRef.current) return;
    try {
      if (routeShapeLine.current) {
        routeShapeLine.current.setMap(null);
        routeShapeLine.current = null;
      }
      const shape = validPath(routeShape);
      if (shape.length < 2) return;

      const maps = mapsRef.current;
      const map = mapRef.current;
      const path = shape.map(([lat, lng]) => ({ lat, lng }));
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
    } catch (_error) {
      // A pattern that cannot be drawn leaves the view where it was.
      console.warn('Transit map: a route pattern could not be drawn.');
    }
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

  // Planned journey: every leg in its own style, its stops, framed in full. A leg
  // keeps only its usable points, and is dropped when fewer than two remain.
  useEffect(() => {
    if (!ready || !mapRef.current) return;
    try {
      const maps = mapsRef.current;
      const map = mapRef.current;

      overlays.current.route?.setMap(null);
      overlays.current.route = null;
      (overlays.current.routeLines || []).forEach((line) => line.setMap(null));
      (overlays.current.routeStops || []).forEach((marker) => marker.setMap(null));
      overlays.current.routeLines = [];
      overlays.current.routeStops = [];

      const bounds = new maps.LatLngBounds();
      const legs = (routeLegs || [])
        .map((leg) => ({ leg, path: validPath(leg?.path) }))
        .filter((entry) => entry.path.length > 1);

      if (legs.length > 0) {
        legs.forEach(({ leg, path: points }) => {
          const walking = leg.kind === 'walk' || leg.kind === 'bike';
          const path = points.map(([lat, lng]) => ({ lat, lng }));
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
            if (!isValidLatLng(stop?.lat, stop?.lng)) return;
            overlays.current.routeStops.push(
              new maps.Marker({ map, position: { lat: stop.lat, lng: stop.lng }, icon: stopIcon(maps), title: stop.name, zIndex: 3 })
            );
          });
        });

        map.fitBounds(bounds, fitPadding());
        return;
      }

      const plainPath = validPath(routePath);
      if (plainPath.length < 2) return;
      const path = plainPath.map(([lat, lng]) => ({ lat, lng }));
      overlays.current.route = new maps.Polyline({ map, path, strokeColor: '#2563eb', strokeWeight: 5, strokeOpacity: 0.9 });
      path.forEach((point) => bounds.extend(point));
      map.fitBounds(bounds, fitPadding());
    } catch (_error) {
      // A journey that cannot be drawn leaves the map and the sheet working.
      console.warn('Transit map: the journey line could not be drawn.');
    }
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

  // Following a journey keeps the rider's bus in view, or the rider when their
  // bus is not reporting.
  useEffect(() => {
    if (!ready || !mapRef.current || !tracking) return;
    setFollow(true);
    const marker = followBusKey ? busMarkers.current.get(followBusKey) : null;
    const anchor = marker ? marker.getPosition() : userPosition;
    if (!anchor) return;
    mapRef.current.panTo(anchor);
    if (!marker) mapRef.current.setZoom(zoomForAccuracy(accuracy));
  }, [tracking, followBusKey]);

  // Follow me: the map keeps the rider in view as they move along the journey.
  // While their bus is the thing being followed, the frame loop does the panning.
  useEffect(() => {
    if (!ready || !follow || !userPosition || !mapRef.current) return;
    if (followBusKey) return;
    mapRef.current.panTo(userPosition);
  }, [ready, follow, userPosition?.lat, userPosition?.lng, followBusKey]);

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

  // Google refused the key or could not be reached: the rider still gets a real
  // map of their journey, drawn from OpenStreetMap instead of an empty panel.
  if (failure) {
    return (
      <OsmMap
        userPosition={userPosition}
        accuracy={accuracy}
        startCoords={startCoords}
        endCoords={endCoords}
        routeLegs={routeLegs}
        routePath={routePath}
        nearbyStops={nearbyStops}
        indexStops={indexStops}
        liveVehicles={liveVehicles}
        focus={focus}
        onPickDestination={onPickDestination}
        onPinSelect={onPinSelect}
        onVehicleSelect={onVehicleSelect}
        onZoomChange={onZoomChange}
        showStops={showStops}
        stopsPinned={stopsPinned}
        onToggleStops={onToggleStops}
        onLocate={onLocate}
        locating={locating}
        navigating={navigating}
        tracking={tracking}
        followBusKey={followBusKey}
      />
    );
  }

  return (
    <div className="relative h-full min-h-[280px] w-full overflow-hidden bg-muted">
      <div ref={containerRef} className="absolute inset-0" aria-label="Transit map" />

      {!ready && (
        <div className="absolute inset-0 flex items-center justify-center bg-muted p-4">
          <div className="flex flex-col items-center gap-2">
            <Loader2 className="h-5 w-5 animate-spin text-primary" />
            <p className="text-[11px] font-medium text-muted-foreground">Loading the map…</p>
          </div>
        </div>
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