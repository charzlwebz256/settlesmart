import { isValidLatLng } from '@/lib/mapGuards';
import { busKey, shortLabel } from '@/lib/etsLive';
import { planTravel, travelAt, turnTowards } from '@/lib/busAnimation';

// The live-bus layer: one DOM element per bus, moved and turned with a CSS
// transform. Nothing is created or destroyed while the buses travel, so the map
// stays smooth on a mid-range phone.

const FRAME_MS = 33; // about 30 frames a second

// A bus seen from above: its route colour fills the body, white windows read as
// a bus at a glance. The element itself is turned to the way it is driving.
function busGlyph(color, dim) {
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="44" height="44" viewBox="0 0 44 44">` +
    `<g opacity="${dim ? 0.45 : 1}">` +
    `<rect x="13.5" y="7.5" width="17" height="31" rx="6.5" fill="rgba(0,0,0,0.22)"/>` +
    `<rect x="13.5" y="6" width="17" height="31" rx="6.5" fill="${color}" stroke="#ffffff" stroke-width="2.2"/>` +
    `<rect x="16.5" y="9" width="11" height="6" rx="2" fill="#ffffff" opacity="0.95"/>` +
    `<rect x="17.5" y="18.5" width="9" height="2.6" rx="1.3" fill="#ffffff" opacity="0.5"/>` +
    `<rect x="17" y="29.5" width="10" height="4.5" rx="1.8" fill="#ffffff" opacity="0.8"/>` +
    `</g></svg>`
  );
}

// Buses on one route sitting together: a pill with the route number and a count.
function clusterGlyph(color, dim, label, count) {
  const safe = String(label || 'Bus').replace(/[<>&"']/g, '');
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 48 48">` +
    `<g opacity="${dim ? 0.45 : 1}">` +
    `<rect x="3" y="15" width="31" height="22" rx="10" fill="rgba(0,0,0,0.22)"/>` +
    `<rect x="3" y="13" width="31" height="22" rx="10" fill="${color}" stroke="#ffffff" stroke-width="2.2"/>` +
    `<text x="18.5" y="28.5" text-anchor="middle" font-family="Inter,Helvetica,Arial,sans-serif" font-size="13" font-weight="700" fill="#ffffff">${safe}</text>` +
    `<circle cx="36" cy="14" r="9" fill="#111827" stroke="#ffffff" stroke-width="2.2"/>` +
    `<text x="36" y="18" text-anchor="middle" font-family="Inter,Helvetica,Arial,sans-serif" font-size="11" font-weight="700" fill="#ffffff">${count}</text>` +
    `</g></svg>`
  );
}

// The road this route drives, in the direction this bus is going.
function shapeFor(vehicle, busShapes) {
  const routeId = vehicle?.route_id;
  if (!routeId || !busShapes) return null;
  const direction = vehicle?.direction === '1' ? 1 : vehicle?.direction === '0' ? 0 : null;
  return (
    busShapes[`${routeId}|${direction ?? 0}`] ||
    busShapes[`${routeId}|${direction === 0 ? 1 : 0}`] ||
    null
  );
}

export default function createBusOverlay(maps, map, options = {}) {
  if (!maps?.OverlayView || !map) return null;

  const container = document.createElement('div');
  container.style.cssText =
    'position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none;';

  const items = new Map();
  let projection = null;
  let frame = 0;
  let lastFrame = 0;
  let followKey = null;

  // The glyph is drawn only when a bus changes look, never while it moves.
  const paint = (item, { merged, color, dim, label, count }) => {
    item.merged = merged;
    item.color = color;
    item.dim = dim;
    item.label = label;
    item.count = count;
    const size = merged ? 48 : 44;
    const style = item.el.style;
    style.width = `${size}px`;
    style.height = `${size}px`;
    style.marginLeft = `${-size / 2}px`;
    style.marginTop = `${-size / 2}px`;
    style.zIndex = dim ? '40' : '60';
    item.el.innerHTML = merged ? clusterGlyph(color, dim, label, count) : busGlyph(color, dim);
    if (merged) item.rotation = 0;
    item.painted = null;
  };

  // One element, moved with a transform: no marker is re-created per frame.
  const place = (item, now) => {
    if (!projection || !item.move) return;
    const at = travelAt(item.move, now);
    if (!at) return;
    const point = projection.fromLatLngToDivPixel(new maps.LatLng(at.lat, at.lng));
    if (!point) return;
    const rotation = item.merged ? 0 : Math.round(item.rotation * 10) / 10;
    const painted = item.painted;
    if (painted && painted.x === point.x && painted.y === point.y && painted.r === rotation) {
      return;
    }
    item.painted = { x: point.x, y: point.y, r: rotation };
    item.el.style.transform = `translate3d(${point.x}px, ${point.y}px, 0) rotate(${rotation}deg)`;
  };

  const placeAll = () => {
    const now = Date.now();
    items.forEach((item) => place(item, now));
  };

  const tick = () => {
    frame = 0;
    if (!items.size) return;
    const now = Date.now();
    const dt = now - lastFrame;
    if (lastFrame && dt < FRAME_MS) {
      frame = requestAnimationFrame(tick);
      return;
    }
    lastFrame = now;

    let busy = false;
    items.forEach((item) => {
      const move = item.move;
      // Only the elements that actually changed are written to the DOM, so a
      // parked bus costs nothing while the others travel.
      let dirty = false;
      if (move?.path) {
        const at = travelAt(move, now);
        if (at) {
          move.lat = at.lat;
          move.lng = at.lng;
          if (at.progress >= 1) move.path = null;
          else busy = true;
          const heading = Number.isFinite(move.heading) ? move.heading : at.bearing;
          const next = turnTowards(item.rotation, heading, dt);
          if (Math.abs(next - item.rotation) > 0.05) busy = true;
          item.rotation = next;
          dirty = true;
        }
      } else if (move) {
        const next = turnTowards(item.rotation, move.heading, dt);
        if (Math.abs(next - item.rotation) > 0.05) {
          busy = true;
          dirty = true;
        }
        item.rotation = next;
      }
      if (dirty) place(item, now);
    });

    // Following: the map and the planner hear where the bus looks right now, not
    // where it last reported.
    if (followKey) {
      const item = items.get(followKey);
      if (item?.move) {
        options.onFollow?.({ key: followKey, lat: item.move.lat, lng: item.move.lng });
      }
    }

    if (busy) frame = requestAnimationFrame(tick);
    else lastFrame = 0;
  };

  const start = () => {
    if (frame || !items.size) return;
    // One frame already counts as elapsed, so a heading change eases into place
    // instead of snapping when the loop restarts.
    lastFrame = Date.now() - FRAME_MS;
    frame = requestAnimationFrame(tick);
  };

  /**
   * Draws the clusters the planner handed over: one element per bus, or one per
   * counted group. A report that only repeats what is already known leaves the
   * running animation alone.
   */
  const update = (clusters, busShapes) => {
    const list = Array.isArray(clusters) ? clusters : [];
    if (!items.size && !list.length) return;

    const now = Date.now();
    const seen = new Set();
    let skipped = 0;

    list.forEach((cluster) => {
      // A record with no usable position is counted and skipped, never drawn.
      if (!isValidLatLng(cluster?.lat, cluster?.lng)) {
        skipped += 1;
        return;
      }

      const merged = Boolean(cluster?.merged) && cluster.count > 1;
      const key = merged ? `cluster:${cluster.key}` : busKey(cluster.vehicle);
      seen.add(key);

      const color = cluster.color || '#0f766e';
      const dim = Boolean(cluster.dim);
      const label = cluster.label || 'Bus';
      const count = merged ? cluster.count : 1;

      let item = items.get(key);
      if (!item) {
        const el = document.createElement('div');
        el.style.cssText =
          'position:absolute;left:0;top:0;pointer-events:auto;cursor:pointer;will-change:transform;';
        item = {
          key,
          el,
          move: { lat: cluster.lat, lng: cluster.lng, path: null, heading: null },
          // A bus that appears is already facing the way it drives.
          rotation: Number.isFinite(cluster.vehicle?.bearing) ? cluster.vehicle.bearing : 0,
          stamp: null,
          sampleAt: Number.isFinite(Number(cluster.vehicle?.timestamp))
            ? Number(cluster.vehicle.timestamp)
            : null,
          painted: null,
          merged: null,
          cluster,
          vehicle: null,
        };
        // A tap on a bus is a tap on the bus, not a dropped pin on the map.
        maps.OverlayView.preventMapHitsFrom?.(el);
        el.addEventListener('click', (event) => {
          event.stopPropagation();
          if (item.merged) options.onClick?.({ merged: true, cluster: item.cluster });
          else options.onClick?.({ merged: false, vehicle: item.vehicle });
        });
        container.appendChild(el);
        items.set(key, item);
      }

      if (
        item.merged !== merged ||
        item.color !== color ||
        item.dim !== dim ||
        item.label !== label ||
        item.count !== count
      ) {
        paint(item, { merged, color, dim, label, count });
      }

      item.cluster = cluster;
      item.vehicle = merged ? null : cluster.vehicle;
      item.el.title = merged ? `${label} · ${count} buses here` : shortLabel(cluster.vehicle);

      // The same report seen again is not a new move: retarget only on new data.
      const stamp = `${cluster.vehicle?.timestamp ?? ''}|${cluster.lat.toFixed(5)}|${cluster.lng.toFixed(5)}|${count}`;
      if (item.stamp !== stamp) {
        // How long the feed took between the two reports: the glide fills it.
        const reportedAt = Number(cluster.vehicle?.timestamp);
        const elapsedMs =
          Number.isFinite(reportedAt) && Number.isFinite(item.sampleAt)
            ? (reportedAt - item.sampleAt) * 1000
            : null;
        if (Number.isFinite(reportedAt)) item.sampleAt = reportedAt;
        item.stamp = stamp;
        item.move = planTravel(item.move, {
          from: { lat: item.move.lat, lng: item.move.lng },
          target: { lat: cluster.lat, lng: cluster.lng },
          vehicle: cluster.vehicle,
          shape: shapeFor(cluster.vehicle, busShapes),
          now,
          elapsedMs,
        });
      }
    });

    items.forEach((item, key) => {
      if (seen.has(key)) return;
      item.el.remove();
      items.delete(key);
    });

    if (skipped > 0) {
      console.warn(`Transit map: skipped ${skipped} bus report(s) without a usable position.`);
    }

    placeAll();
    start();
  };

  const setFollow = (key) => {
    followKey = key || null;
    if (followKey) start();
  };

  const positionOf = (key) => {
    const item = items.get(key);
    return item?.move ? { lat: item.move.lat, lng: item.move.lng } : null;
  };

  const destroy = () => {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    items.forEach((item) => item.el.remove());
    items.clear();
    overlay.setMap(null);
    if (container.parentNode) container.parentNode.removeChild(container);
  };

  const overlay = new maps.OverlayView();
  overlay.onAdd = () => {
    const panes = overlay.getPanes();
    if (!panes) return;
    (panes.overlayMouseTarget || panes.overlayLayer || panes.floatPane).appendChild(container);
  };
  overlay.draw = () => {
    projection = overlay.getProjection() || projection;
    placeAll();
  };
  overlay.onRemove = () => {
    if (container.parentNode) container.parentNode.removeChild(container);
  };
  overlay.setMap(map);

  return { update, setFollow, positionOf, destroy };
}