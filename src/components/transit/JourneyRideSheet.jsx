import { useEffect, useMemo, useRef, useState } from 'react';
import { LocateFixed, Radio } from 'lucide-react';
import { agoText, findLiveVehicle, minutesToStop, nearestStopIndex } from '@/lib/journeyLive';
import { useLanguage } from '@/lib/i18n/LanguageProvider';
import RideSheetTimeline from './RideSheetTimeline';
import RideStopDetail from './RideStopDetail';
import JourneyLiveProgress from './JourneyLiveProgress';
import JourneyAlertBanner from './JourneyAlertBanner';

// Half height keeps the map in view, full height gives the list.
const HALF_VH = 54;
const FULL_VH = 92;
// A hand scroll pauses the follow for this long before it resumes.
const PAUSE_MS = 10000;
// Anything within this window after a programmatic scroll is that scroll, not a hand.
const PROGRAMMATIC_MS = 700;

/**
 * The ride, stop by stop, in a sheet that sits over the map while the bus runs:
 * dragged to half height the map stays visible, dragged up the list takes the
 * screen. The map keeps following the vehicle behind it.
 */
export default function JourneyRideSheet({ option, destination, vehicles, feedAt }) {
  const { t } = useLanguage();
  const [expanded, setExpanded] = useState(true);
  // The stop the rider tapped, with its own details.
  const [selected, setSelected] = useState(null);
  const [dragHeight, setDragHeight] = useState(null);
  const [paused, setPaused] = useState(false);
  const [held, setHeld] = useState({ leg: -1, index: -1 });
  const sheetRef = useRef(null);
  const boxRef = useRef(null);
  const nextRef = useRef(null);
  const dragRef = useRef(null);
  const programmaticRef = useRef(0);
  const pauseTimer = useRef(null);

  const rides = useMemo(
    () => (option?.legs || []).map((leg, index) => ({ leg, index })).filter((ride) => ride.leg.kind === 'ride'),
    [option]
  );

  // The ride the sheet follows: the one a bus is reporting on, else the first.
  const active = useMemo(() => {
    const reporting = rides.find((ride) => findLiveVehicle(ride.leg, vehicles, feedAt));
    return reporting || rides[0] || null;
  }, [rides, vehicles, feedAt]);

  const vehicle = active ? findLiveVehicle(active.leg, vehicles, feedAt) : null;
  const liveIndex = vehicle && active ? nearestStopIndex(active.leg.stops, vehicle) : -1;

  // The marker only ever moves forward, and stays where it was when the feed goes
  // quiet, so a stale report never advances the list.
  useEffect(() => {
    if (!active || liveIndex < 0) return;
    setHeld((current) =>
      current.leg === active.index
        ? { leg: current.leg, index: Math.max(current.index, liveIndex) }
        : { leg: active.index, index: liveIndex }
    );
  }, [liveIndex, active?.index]);

  const stops = active?.leg.stops || [];
  const reached = liveIndex >= 0 ? liveIndex : held.leg === active?.index ? held.index : -1;
  const nextIndex = reached + 1 < stops.length ? reached + 1 : -1;
  const arrived = stops.length > 0 && reached >= stops.length - 1;
  const board = active && option?.legs?.[active.index - 1]?.kind === 'board' ? option.legs[active.index - 1] : null;
  const ago = vehicle ? agoText(t, vehicle) : null;
  // The walk that gets the rider to the stop, and the one at the other end.
  const walkToBoard = active && option?.legs?.[active.index - 2]?.kind === 'walk' ? option.legs[active.index - 2] : null;
  const lastLeg = option?.legs?.[option.legs.length - 1];
  const finalWalk = lastLeg?.kind === 'walk' ? lastLeg : null;

  // What the rider needs to know right now, from the live position alone: the
  // bus on its way, the stop before theirs, and the stop where they get off.
  const alert = useMemo(() => {
    if (!vehicle || !stops.length) return null;
    // Still on its way to the boarding stop: say how far off it is.
    if (reached <= 0) {
      const minutes = minutesToStop(stops[0], vehicle);
      if (Number.isFinite(minutes) && minutes <= 5) {
        return { tone: 'info', title: t('journey.alertBusNear', { min: minutes }), detail: stops[0].name };
      }
      return null;
    }
    const alight = stops[stops.length - 1];
    const left = stops.length - 1 - reached;
    if (left <= 0) {
      return { tone: 'arrive', title: t('journey.alertGetOffNow'), detail: t('journey.alertGetOffDetail', { stop: alight.name }) };
    }
    if (left === 1) {
      return { tone: 'warn', title: t('journey.alertNextStop'), detail: t('journey.alertGetOffDetail', { stop: alight.name }) };
    }
    return null;
  }, [vehicle, reached, stops, t]);

  const scrollToNext = (behavior) => {
    const box = boxRef.current;
    const row = nextRef.current;
    if (!box || !row) return;
    programmaticRef.current = Date.now();
    box.scrollTo({ top: Math.max(0, row.offsetTop - box.clientHeight * 0.35), behavior: behavior || 'smooth' });
  };

  // Keep the next stop in view as the bus reports, unless a hand took over.
  useEffect(() => {
    if (paused) return;
    scrollToNext();
  }, [nextIndex, arrived, expanded, paused]);

  useEffect(() => () => clearTimeout(pauseTimer.current), []);

  // A new journey is a new list, so an old stop's details never linger.
  useEffect(() => setSelected(null), [option]);

  const handleScroll = () => {
    if (Date.now() - programmaticRef.current < PROGRAMMATIC_MS) return;
    setPaused(true);
    clearTimeout(pauseTimer.current);
    pauseTimer.current = setTimeout(() => setPaused(false), PAUSE_MS);
  };

  const jumpToBus = () => {
    clearTimeout(pauseTimer.current);
    setPaused(false);
    scrollToNext();
  };

  const onPointerDown = (event) => {
    const height = sheetRef.current?.offsetHeight || 0;
    dragRef.current = { y: event.clientY, height };
    setDragHeight(height);
    event.currentTarget.setPointerCapture?.(event.pointerId);
  };

  const onPointerMove = (event) => {
    const drag = dragRef.current;
    if (!drag) return;
    const next = drag.height + (drag.y - event.clientY);
    const min = window.innerHeight * 0.3;
    const max = window.innerHeight * 0.95;
    setDragHeight(Math.min(max, Math.max(min, next)));
  };

  const onPointerUp = () => {
    if (!dragRef.current) return;
    const height = dragHeight || dragRef.current.height;
    setExpanded(height > window.innerHeight * 0.72);
    dragRef.current = null;
    setDragHeight(null);
  };

  if (!option || !active) return null;

  const height = dragHeight ? `${dragHeight}px` : `${expanded ? FULL_VH : HALF_VH}dvh`;

  return (
    <div className="fixed inset-x-0 bottom-0 z-50 mx-auto w-full max-w-xl">
      {/* The details stay up for the whole ride: they are the ride. */}
      <div
        ref={sheetRef}
        className="flex flex-col overflow-hidden rounded-t-2xl border-t border-border/60 bg-card shadow-[0_-18px_40px_-20px_rgba(0,0,0,0.55)]"
        style={{ height, transition: dragHeight ? 'none' : 'height 0.25s ease' }}
      >
        <div
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          role="separator"
          aria-label={t('journey.dragSheet')}
          className="flex cursor-grab touch-none justify-center py-2"
        >
          <span className="h-1.5 w-10 rounded-full bg-muted-foreground/30" aria-hidden="true" />
        </div>

        <JourneyAlertBanner alert={alert} />

        <header className="flex items-center gap-1 px-3 pt-1 text-[10px] font-semibold">
          {vehicle ? (
            <>
              <Radio className="h-2.5 w-2.5 text-primary" />
              <span className="text-primary">{t('journey.liveUpdated', { ago: ago || '' })}</span>
            </>
          ) : (
            <span className="text-muted-foreground">{t('journey.scheduledPosition')}</span>
          )}
        </header>

        <JourneyLiveProgress
          option={option}
          reached={reached}
          stops={stops}
          vehicle={vehicle}
          board={board}
          walkToBoard={walkToBoard}
          finalWalk={finalWalk}
          destination={destination}
        />

        <div ref={boxRef} onScroll={handleScroll} className="flex-1 overflow-y-auto px-3 pb-24">
          <RideSheetTimeline
            option={option}
            destination={destination}
            activeIndex={active.index}
            reached={reached}
            live={Boolean(vehicle)}
            vehicle={vehicle}
            nextIndex={nextIndex}
            arrived={arrived}
            nextRef={nextRef}
            onStopSelect={setSelected}
          />
        </div>
      </div>

      {selected && (
        <RideStopDetail
          selection={selected}
          vehicle={selected.leg === active.leg ? vehicle : null}
          onClose={() => setSelected(null)}
        />
      )}

      {paused && !arrived && (
        <button
          type="button"
          onClick={jumpToBus}
          className="absolute bottom-[calc(1rem+env(safe-area-inset-bottom))] left-1/2 z-10 flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-primary px-3.5 py-2 text-[11px] font-bold text-primary-foreground shadow-lg"
        >
          <LocateFixed className="h-3.5 w-3.5" />
          {t('journey.jumpToBus')}
        </button>
      )}
    </div>
  );
}