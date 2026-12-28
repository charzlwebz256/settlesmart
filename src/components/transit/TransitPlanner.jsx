import { useState, useEffect, useMemo, useRef } from 'react';
import { base44 } from '@/api/base44Client';
import { Bike, Bus, Footprints, Fuel, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import SmartMap from '@/components/transit/SmartMap';
import MapPinCard from '@/components/transit/MapPinCard';
import TransitControlPanel from '@/components/transit/TransitControlPanel';
import LocationConsent from '@/components/consent/LocationConsent';
import { useConsent } from '@/hooks/useConsent';
import { CONSENT_TYPES } from '@/lib/consent';
import TransitAppPromo from '@/components/transit/TransitAppPromo';
import LocationStatusBar from '@/components/transit/LocationStatusBar';
import NearbyTransitPanel from '@/components/transit/NearbyTransitPanel';
import NavigationBanner from '@/components/transit/NavigationBanner';
import JourneyProgress from '@/components/transit/JourneyProgress';
import { useDeviceLocation } from '@/hooks/useDeviceLocation';
import { useDeviceOrientation } from '@/hooks/useDeviceOrientation';
import useVoiceGuidance from '@/hooks/useVoiceGuidance';
import { useNearbyStops } from '@/hooks/useNearbyStops';
import { useLocation_ } from '@/lib/LocationContext';
import { accuracyBand, distanceMeters } from '@/lib/geo';
import { isValidLatLng } from '@/lib/mapGuards';
import { buildTrack, buildGuidance } from '@/lib/navigation';
import { formatMinutes } from '@/lib/duration';
import EtsLiveStrip from '@/components/transit/EtsLiveStrip';
import LiveBusCard from '@/components/transit/LiveBusCard';
import useEtsLiveTransit from '@/hooks/useEtsLiveTransit';
import useBusShapes from '@/hooks/useBusShapes';
import { useEtsRouteShape, useEtsStops } from '@/hooks/useEtsIndex';
import { busKey } from '@/lib/etsLive';
import { clusterVehicles } from '@/lib/busClusters';
import usePlaceSuggestions from '@/hooks/usePlaceSuggestions';
import JourneySearch from '@/components/transit/JourneySearch';
import JourneyDetail from '@/components/transit/JourneyDetail';
import JourneyBottomBar from '@/components/transit/JourneyBottomBar';
import JourneyResumePill from '@/components/transit/JourneyResumePill';
import JourneyAlert from '@/components/transit/JourneyAlert';
import JourneyMapRail from '@/components/transit/JourneyMapRail';
import RouteOptionsScreen from '@/components/transit/RouteOptionsScreen';
import ServiceAlertDialog from '@/components/transit/ServiceAlertDialog';
import AlertsButton from '@/components/transit/AlertsButton';
import useServiceAlerts from '@/hooks/useServiceAlerts';
import { trackingState } from '@/lib/journeyTracking';
import StartPointSheet from '@/components/transit/StartPointSheet';
import JourneyTimeSheet from '@/components/transit/JourneyTimeSheet';
import BusRadiusControl from '@/components/transit/BusRadiusControl';
import useNearbyBuses, { DEFAULT_BUS_RADIUS } from '@/hooks/useNearbyBuses';
import useStartPoint from '@/hooks/useStartPoint';
import { saveJourney, readSavedJourneys, removeJourney } from '@/lib/startPoint';
import { departureInstant } from '@/lib/journeyReminderTime';
import SaveJourneyDialog from '@/components/transit/SaveJourneyDialog';
import SavedJourneys from '@/components/transit/SavedJourneys';
import JourneyReminderDialog from '@/components/transit/JourneyReminderDialog';
import ServiceAlertBanner from '@/components/transit/ServiceAlertBanner';
import { saveRunningJourney, loadRunningJourney, clearRunningJourney } from '@/lib/runningJourney';
import { useLanguage } from '@/lib/i18n/LanguageProvider';
import { edmontonNow } from '@/lib/edmontonTime';
import { timeChoiceLabel } from '@/lib/journeyTime';

const MODES = [
  { id: 'driving', label: 'Car', icon: Fuel },
  { id: 'transit', label: 'Bus', icon: Bus },
  { id: 'walking', label: 'Walk', icon: Footprints },
  { id: 'bicycling', label: 'Bike', icon: Bike },
];

// Stable empty lists, so the map's live layers are not rebuilt on every render in
// cities that have no live feed.
const NO_VEHICLES = [];
const NO_STOPS = [];
const NO_SHAPE = [];

const REVERSE_AFTER_M = 25;
const RELOAD_STOPS_AFTER_M = 400;
// At or past this zoom the map is showing a neighbourhood, not a whole city.
const NEIGHBOURHOOD_ZOOM = 15;

/**
 * The live transit planner: map plus directions sidebar.
 * `embedded` shrinks it to fit inside a card (Explore) instead of a full page.
 */
export default function TransitPlanner({ embedded = false, autoLocate = false, refreshSignal = 0 }) {
  const [myAddress, setMyAddress] = useState('');
  const [myPostal, setMyPostal] = useState('');
  const [resolvingAddress, setResolvingAddress] = useState(false);
  // The start point is set once, then stays put for the whole journey.
  const startLockedRef = useRef(false);
  const geocodedAtRef = useRef(null);

  const [error, setError] = useState(null);
  const [startInput, setStartInput] = useState('');
  const [endInput, setEndInput] = useState('');
  const [startCoords, setStartCoords] = useState(null);
  const [endCoords, setEndCoords] = useState(null);
  const [selectedMode, setSelectedMode] = useState('transit');
  const [routeData, setRouteData] = useState(null);
  const [routeLoading, setRouteLoading] = useState(false);
  const [startSuggestions, setStartSuggestions] = useState([]);
  const [endSuggestions, setEndSuggestions] = useState([]);
  const [showStartSuggestions, setShowStartSuggestions] = useState(false);
  const [showEndSuggestions, setShowEndSuggestions] = useState(false);
  // Stops stay off at city zoom: they only appear close in, or when pinned on.
  const [showStops, setShowStops] = useState(false);
  const [mapZoom, setMapZoom] = useState(null);
  // Live buses are only drawn around the rider, inside this radius.
  const [busRadius, setBusRadius] = useState(DEFAULT_BUS_RADIUS);
  // The stops layer shows close in, or anywhere while the toggle pins it on.
  const stopsVisible = showStops || (Number.isFinite(mapZoom) && mapZoom >= NEIGHBOURHOOD_ZOOM);
  const [selectedOption, setSelectedOption] = useState(0);
  const [navigating, setNavigating] = useState(false);
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [clock, setClock] = useState(() => Date.now());
  const stopsCenterRef = useRef(null);
  const { city, province } = useLocation_();
  // The map follows the person's own location, and their saved city from the
  // profile is the fallback. With no city saved it opens on Edmonton, whose
  // schedule the journeys use.
  const isEdmonton = (city || 'Edmonton') === 'Edmonton';
  // A journey being followed asks the feed for a fresh picture twice as often.
  const [tracking, setTracking] = useState(false);
  const live = useEtsLiveTransit(isEdmonton, { running: tracking });
  const [selectedBusKey, setSelectedBusKey] = useState(null);
  // A route tapped on an alert chip is drawn from the daily schedule index, and
  // the network's stops are fetched only while the stops toggle is on.
  const [selectedRoute, setSelectedRoute] = useState(null);
  // The whole network's stops are only fetched when the toggle pins them on;
  // close in, the nearby list is enough to stay readable.
  const etsStops = useEtsStops(isEdmonton && showStops);
  const routeShape = useEtsRouteShape(isEdmonton ? selectedRoute : null);
  const [mapFocus, setMapFocus] = useState(null);
  const [selectedPin, setSelectedPin] = useState(null);

  // A journey starts from one saved place: taken from the person's own location
  // the first time, then kept on this device and on the profile.
  const { start, startReady, save: saveStart } = useStartPoint();
  const [startSheet, setStartSheet] = useState(false);
  const [startCapturing, setStartCapturing] = useState(false);
  // When location is refused, journeys start from the saved city instead.
  const [cityFallback, setCityFallback] = useState(null);
  const effectiveStart = start || cityFallback;
  const [toQuery, setToQuery] = useState('');
  // Matches for the To field: the schedule's own stops and known places, the
  // rider's own city first.
  const { suggestions: toSuggestions, searching: toSearching } = usePlaceSuggestions({
    query: toQuery,
    city,
    province,
    enabled: isEdmonton,
  });
  const [journey, setJourney] = useState({ options: [], loading: false, error: null });
  const [journeyIndex, setJourneyIndex] = useState(0);
  // The list of journeys for the destination, opened as soon as one is planned.
  const [optionsOpen, setOptionsOpen] = useState(false);
  // Closing the journey view hides it; only End stops the run.
  const [journeyViewOpen, setJourneyViewOpen] = useState(true);
  const [journeyArrived, setJourneyArrived] = useState(false);
  const [resumeSignal, setResumeSignal] = useState(0);
  const [dismissedAlert, setDismissedAlert] = useState(null);
  const [journeySaved, setJourneySaved] = useState(false);
  // The bus route drawn over the map, hidden on request until the next journey.
  const [railOpen, setRailOpen] = useState(true);
  // The commutes this person saved on this device, the naming sheet, and the
  // journey whose reminder is being set.
  const [savedJourneys, setSavedJourneys] = useState(() => readSavedJourneys());
  const [saveOpen, setSaveOpen] = useState(false);
  const [remindJourney, setRemindJourney] = useState(null);
  // Alerts the person has closed on the strip, so it stays closed.
  const [dismissedBanner, setDismissedBanner] = useState([]);

  // The routes the chosen journey runs on, so an alert that affects them is
  // brought up once for the person planning the trip.
  const journeyRoutes = useMemo(
    () =>
      journey.options[journeyIndex]
        ? journey.options[journeyIndex].legs
            .filter((leg) => leg.kind === 'board')
            .flatMap((leg) => [leg.route_id, leg.route_short])
            .filter(Boolean)
        : [],
    [journey.options, journeyIndex]
  );
  const serviceAlerts = useServiceAlerts({ alerts: live.alerts, journeyRoutes });

  // The feed's own alert for the route in view, or for the journey being followed,
  // as a strip at the top, on top of the dialog that already exists.
  const bannerAlert = useMemo(() => {
    if (!isEdmonton || !live.alerts?.length || !journeyRoutes.length) return null;
    const wanted = new Set(journeyRoutes.map(String));
    return (
      live.alerts.find((alert) => {
        if (dismissedBanner.includes(alert.id)) return false;
        return (alert.routes || []).some(
          (route) => wanted.has(String(route.id)) || wanted.has(String(route.short))
        );
      }) || null
    );
  }, [isEdmonton, live.alerts, journeyRoutes, dismissedBanner]);

  // When the journey runs: leave now, leave at a time, arrive by one, or the
  // last departures of the evening. All of it in Edmonton's clock.
  const { t, lang } = useLanguage();
  const [timeChoice, setTimeChoice] = useState(() => {
    const now = edmontonNow();
    return { mode: 'leave', seconds: now.seconds, dateKey: now.dateKey, isNow: true };
  });
  const [timeSheet, setTimeSheet] = useState(false);

  // Location is explained in the page first; nothing is requested until Allow,
  // and Not now leaves the planner fully usable with a typed start point.
  // The answer is remembered until it is changed in Profile.
  const locationConsent = useConsent(CONSENT_TYPES.LOCATION_SHARE, '/transit-map');

  const {
    position,
    accuracy,
    heading,
    lastFixAt,
    status,
    error: locationError,
    locating,
    confirmed: locationConfirmed,
    requestOnce,
    start: startWatch,
    stop: stopWatch,
  } = useDeviceLocation({ autoStart: locationConsent.granted && autoLocate });

  // Refused, blocked or unavailable: the planner still works, from the saved city.
  const locationUnavailable = locationConsent.declined || Boolean(locationError);

  // Following a journey watches the position continuously, and the watch is
  // released when the journey ends, so nothing keeps reading GPS in the
  // background afterwards.
  useEffect(() => {
    if (!tracking || !locationConsent.granted) return undefined;
    startWatch();
    return () => {
      if (!autoLocate) stopWatch();
    };
  }, [tracking, locationConsent.granted, autoLocate, startWatch, stopWatch]);

  // The compass is what makes the direction arrow point the right way while standing still.
  const compass = useDeviceOrientation();

  // Spoken turn-by-turn directions, like a navigation app.
  const { voiceOn, voiceSupported, toggleVoice, announce, resetVoice } = useVoiceGuidance();

  const { stops, loading: stopsLoading, error: stopsError, load: loadStops } = useNearbyStops();
  // Stops around the destination, so the closest alighting option is visible too.
  const {
    stops: destStops,
    loading: destStopsLoading,
    error: destStopsError,
    load: loadDestStops,
    clear: clearDestStops,
  } = useNearbyStops();

  const reverseAddress = async (coords) => {
    if (!coords) return null;
    const { data } = await base44.functions.invoke('localAreaInfo', {
      action: 'reverse_address',
      latitude: coords[0],
      longitude: coords[1],
    });
    return data || null;
  };

  // The person's own location, named once, becomes the start point.
  const captureStart = async (coords) => {
    if (!coords) return;
    setStartCapturing(true);
    try {
      const place = await reverseAddress([coords.lat, coords.lng]).catch(() => null);
      const street = String(place?.address || '').split(',')[0].trim();
      await saveStart({
        name: street ? `Your location, ${street}` : 'Your location',
        address: place?.address || '',
        lat: coords.lat,
        lng: coords.lng,
      });
    } finally {
      setStartCapturing(false);
    }
  };

  const autoStartRef = useRef(false);
  const pendingCaptureRef = useRef(false);
  const fallbackTriedRef = useRef(false);

  // First open with nothing saved: the start comes from the person's own
  // location, so they never type it. It is asked for exactly once.
  useEffect(() => {
    if (!startReady || start || locationConsent.loading || !locationConsent.granted) return;
    if (autoStartRef.current) return;
    autoStartRef.current = true;
    if (position) {
      captureStart(position);
      return;
    }
    pendingCaptureRef.current = true;
    requestOnce();
  }, [startReady, start, locationConsent.loading, locationConsent.granted, position]);

  // The fix that answers that request becomes the start, and only that fix.
  useEffect(() => {
    if (!pendingCaptureRef.current || !position) return;
    pendingCaptureRef.current = false;
    captureStart(position);
  }, [position?.lat, position?.lng, lastFixAt]);

  // Refused or unavailable: journeys start from the saved city, quietly.
  useEffect(() => {
    if (!startReady || start || locationConsent.loading || fallbackTriedRef.current) return;
    if (!locationUnavailable || !city) return;
    fallbackTriedRef.current = true;
    const label = [city, province, 'Canada'].filter(Boolean).join(', ');
    geocodeAddress(label)
      .then((coords) => {
        if (!coords) return;
        setCityFallback({
          name: city,
          address: [city, province].filter(Boolean).join(', '),
          lat: coords[0],
          lng: coords[1],
        });
      })
      .catch(() => null);
  }, [startReady, start, locationConsent.loading, locationUnavailable, city, province]);

  // Name the rider's position once, and again only after a real move.
  useEffect(() => {
    if (!position) return;
    if (geocodedAtRef.current && distanceMeters(geocodedAtRef.current, position) < REVERSE_AFTER_M) return;
    geocodedAtRef.current = position;
    let alive = true;
    setResolvingAddress(true);
    reverseAddress([position.lat, position.lng])
      .then((place) => {
        if (!alive || !place?.address) return;
        // A point outside Canada is not a Canadian address: never present it as
        // the rider's location.
        if (place.in_canada === false) return;
        setMyAddress(place.address);
        setMyPostal(place.postal_code || '');
      })
      .finally(() => {
        if (alive) setResolvingAddress(false);
      });
    return () => {
      alive = false;
    };
  }, [position?.lat, position?.lng]);

  // Nearby stops follow the rider, refreshed only after moving a meaningful distance.
  // The list stays useful in the sidebar; the map draws it only close in.
  useEffect(() => {
    if (!position) return;
    if (stopsCenterRef.current && distanceMeters(stopsCenterRef.current, position) < RELOAD_STOPS_AFTER_M) return;
    stopsCenterRef.current = position;
    loadStops([position.lat, position.lng]);
  }, [position?.lat, position?.lng, loadStops]);

  // Stops around wherever the rider is heading, so the closest way off is clear.
  useEffect(() => {
    if (!endCoords) {
      clearDestStops();
      return;
    }
    loadDestStops(endCoords);
  }, [endCoords?.join(','), loadDestStops, clearDestStops]);

  const toggleStops = () => setShowStops((pinned) => !pinned);

  // A deliberate tap: the device position becomes the saved start point.
  const useMyLocation = () => {
    setShowStartSuggestions(false);
    locateStart();
  };

  const getPlaceSuggestions = async (query, setSuggestions, setShow) => {
    if (!query.trim() || query.length < 2) {
      setSuggestions([]);
      return;
    }
    // The rider's own city, province and live position travel with the search, so
    // the closest real places come back first instead of a same-named place elsewhere.
    const { data } = await base44.functions.invoke('localAreaInfo', {
      action: 'place_lookup',
      query,
      city,
      province,
      near: position ? [position.lat, position.lng] : undefined,
    });
    setSuggestions(data?.places || []);
    setShow(true);
  };

  const geocodeAddress = async (address) => {
    if (!address.trim()) return null;
    const { data } = await base44.functions.invoke('localAreaInfo', { action: 'geocode', address });
    return data?.lat !== undefined && data?.lng !== undefined ? [data.lat, data.lng] : null;
  };

  const handleStartChange = (value) => {
    startLockedRef.current = true;
    setStartInput(value);
    getPlaceSuggestions(value, setStartSuggestions, setShowStartSuggestions);
  };

  const handleStartSelect = (place) => {
    startLockedRef.current = true;
    setStartInput(place.address);
    setStartCoords([place.lat, place.lng]);
    setShowStartSuggestions(false);
  };

  const handleEndChange = (value) => {
    setEndInput(value);
    getPlaceSuggestions(value, setEndSuggestions, setShowEndSuggestions);
  };

  const handleEndSelect = (place) => {
    setEndInput(place.address);
    setEndCoords([place.lat, place.lng]);
    setShowEndSuggestions(false);
  };

  const getRoute = async (options = {}) => {
    const origin = options.start || startCoords || (position ? [position.lat, position.lng] : null);
    if (!origin) {
      setError('Allow location access or set a starting point first.');
      return;
    }
    setRouteLoading(true);
    setError(null);
    try {
      const destination = options.end || endCoords || (await geocodeAddress(endInput));
      if (!destination) {
        setError('We could not find that destination. Pick one from the suggestions.');
        return;
      }
      setEndCoords(destination);
      const mode = options.mode || selectedMode;
      if (options.mode) setSelectedMode(options.mode);
      const { data: result } = await base44.functions.invoke('localAreaInfo', {
        action: 'route',
        start: origin,
        end: destination,
        mode: mode === 'bicycling' ? 'cycling' : mode,
      });
      setRouteData(result?.route || null);
      setSelectedOption(0);
      setNavigating(false);
      setBannerDismissed(false);
    } finally {
      setRouteLoading(false);
    }
  };

  const walkToStop = (stop) => {
    setEndInput(stop.name);
    setEndCoords([stop.lat, stop.lng]);
    setShowEndSuggestions(false);
    getRoute({ end: [stop.lat, stop.lng], mode: 'walking' });
  };

  const pickDestination = async ({ lat, lng }) => {
    setEndCoords([lat, lng]);
    setShowEndSuggestions(false);
    const address = await reverseAddress([lat, lng]);
    setEndInput(address || 'Dropped pin');
  };

  // A tapped pin can become the destination straight from the map.
  const applyAsDestination = (pin) => {
    setEndCoords([pin.lat, pin.lng]);
    setEndInput(pin.address || pin.name);
    setShowEndSuggestions(false);
    setSelectedPin(null);
    getRoute({ end: [pin.lat, pin.lng] });
  };

  // The start is the only origin, and it only changes when the person changes
  // it: panning, zooming, changing the radius or reopening never moves it.
  useEffect(() => {
    if (!effectiveStart) return;
    setStartCoords([effectiveStart.lat, effectiveStart.lng]);
    setStartInput(effectiveStart.name || effectiveStart.address || 'Start');
  }, [effectiveStart?.lat, effectiveStart?.lng, effectiveStart?.name]);

  const planJourneyTo = async (destination, choice) => {
    if (!effectiveStart) {
      setStartSheet(true);
      return;
    }
    const when = choice || timeChoice;
    let target = destination || (endCoords ? { name: endInput, lat: endCoords[0], lng: endCoords[1] } : null);
    if (!target && toQuery.trim()) {
      const coords = await geocodeAddress(toQuery);
      if (coords) {
        target = { name: toQuery, lat: coords[0], lng: coords[1] };
        setEndCoords(coords);
        setEndInput(toQuery);
      }
    }
    if (!target || !Number.isFinite(target.lat) || !Number.isFinite(target.lng)) return;
    setJourney((current) => ({ ...current, loading: true, error: null }));
    setJourneySaved(false);
    setTracking(false);
    setJourneyArrived(false);
    setJourneyViewOpen(true);
    setResumeSignal(0);
    clearRunningJourney();
    setDismissedAlert(null);
    setRailOpen(true);
    try {
      const { data } = await base44.functions.invoke('etsLiveTransit', {
        action: 'journey',
        from: { name: effectiveStart.name, lat: effectiveStart.lat, lng: effectiveStart.lng },
        to: { name: target.name, lat: target.lat, lng: target.lng },
        mode: when.mode,
        // "Leave now" leaves the clock to the schedule server, so the search
        // always starts from the real Edmonton time.
        ...(when.isNow ? {} : { clock: when.seconds }),
      });
      const options = data?.options || [];
      setJourney({
        options,
        loading: false,
        error: options.length ? null : 'No journey found just now. Try a nearby stop or another destination.',
      });
      setJourneyIndex(0);
      // The list comes first: every journey found, then the one they pick.
      setOptionsOpen(options.length > 0);
    } catch (_error) {
      setJourney({ options: [], loading: false, error: 'The schedule could not be reached. Try again.' });
    }
  };

  const chooseDestination = (place) => {
    setToQuery(place.name);
    setEndInput(place.name);
    setEndCoords([place.lat, place.lng]);
    planJourneyTo(place);
  };

  // A deliberate tap inside the From row: take the start from the device again.
  const locateStart = () => {
    if (!locationConsent.granted) {
      locationConsent.reopen();
      return;
    }
    pendingCaptureRef.current = true;
    requestOnce();
  };

  // Only a deliberate pick changes the start, and the choice is kept everywhere.
  const pickStart = (place) => {
    setStartSheet(false);
    saveStart({
      name: place.name,
      address: place.address || place.name,
      lat: place.lat,
      lng: place.lng,
    });
    setJourney({ options: [], loading: false, error: null });
    setJourneySaved(false);
    setTracking(false);
    setJourneyArrived(false);
    setJourneyViewOpen(true);
    setResumeSignal(0);
    clearRunningJourney();
    setDismissedAlert(null);
    setRailOpen(true);
  };

  // Saving keeps the trip, its nickname and the departure it was planned for, so a
  // reminder can be honest about a real bus.
  const saveCurrentJourney = (nickname) => {
    const option = journey.options[journeyIndex];
    if (!option || !effectiveStart) return;
    const plannedFor = timeChoice.isNow ? edmontonNow().dateKey : timeChoice.dateKey;
    const departure = departureInstant(plannedFor, option.depart);
    const next = saveJourney({
      nickname,
      from: {
        name: effectiveStart.name,
        address: effectiveStart.address,
        lat: effectiveStart.lat,
        lng: effectiveStart.lng,
      },
      to: endCoords ? { name: endInput, lat: endCoords[0], lng: endCoords[1] } : null,
      depart_at: option.depart_at,
      depart_at_iso: departure ? departure.toISOString() : null,
      depart_label: option.depart_at,
      arrive_at: option.arrive_at,
      total_minutes: option.total_minutes,
      saved_at: new Date().toISOString(),
    });
    setSavedJourneys(next);
    setJourneySaved(true);
  };

  // One tap on a saved journey plans that same trip again.
  const openSavedJourney = (saved) => {
    if (!Number.isFinite(saved?.to?.lat) || !Number.isFinite(saved?.to?.lng)) return;
    const name = saved.to.name || 'Destination';
    setToQuery(name);
    setEndInput(name);
    setEndCoords([saved.to.lat, saved.to.lng]);
    planJourneyTo({ name, lat: saved.to.lat, lng: saved.to.lng });
  };

  const forgetSavedJourney = (saved) => {
    setSavedJourneys(removeJourney(saved.id));
  };

  const pinDistance = useMemo(() => {
    if (!selectedPin || !position) return null;
    const metres = distanceMeters(position, { lat: selectedPin.lat, lng: selectedPin.lng });
    return metres < 1000 ? `${Math.round(metres)} m away` : `${(metres / 1000).toFixed(1)} km away`;
  }, [selectedPin?.lat, selectedPin?.lng, position?.lat, position?.lng]);

  // The tapped bus is looked up again on every refresh, so its position and the
  // time it reported stay current while the card is open.
  const selectedBus = useMemo(
    () => live.vehicles.find((vehicle) => busKey(vehicle) === selectedBusKey) || null,
    [live.vehicles, selectedBusKey]
  );

  // Buses are drawn around the person: their live fix when there is one, and
  // otherwise the start point they already chose.
  const nearCenter = useMemo(
    () => position || (effectiveStart ? { lat: effectiveStart.lat, lng: effectiveStart.lng } : null),
    [position?.lat, position?.lng, effectiveStart?.lat, effectiveStart?.lng]
  );
  const nearby = useNearbyBuses(isEdmonton ? live.vehicles : NO_VEHICLES, nearCenter, busRadius);

  // The journey being followed, worked out from the rider's own fix and the bus
  // the feed says is running their trip.
  // The map reports where the followed bus looks between reports, so the stop
  // highlight and the progress bar move with the arrow instead of in steps.
  const [followPos, setFollowPos] = useState(null);
  const trackingVehicles = useMemo(() => {
    if (!tracking || !followPos?.key) return live.vehicles;
    return live.vehicles.map((vehicle) =>
      busKey(vehicle) === followPos.key
        ? { ...vehicle, latitude: followPos.lat, longitude: followPos.lng }
        : vehicle
    );
  }, [live.vehicles, tracking, followPos?.key, followPos?.lat, followPos?.lng]);

  const tracked = useMemo(
    () =>
      tracking && journey.options[journeyIndex]
        ? trackingState({
            option: journey.options[journeyIndex],
            vehicles: trackingVehicles,
            feedAt: live.fetchedAt,
            passenger: position,
            fixAt: lastFixAt,
          })
        : null,
    [tracking, journey.options, journeyIndex, trackingVehicles, live.fetchedAt, position?.lat, position?.lng, lastFixAt, clock]
  );

  // The stop the bus is at, so resuming opens the sheet where the rider is.
  const currentStopIndex = tracked?.state?.live ? Math.max(0, Math.floor(tracked.state.position)) : 0;

  const persistJourney = (viewOpen) => {
    const option = journey.options[journeyIndex];
    if (!option) return;
    saveRunningJourney({ option, to: endCoords, viewOpen });
  };

  const startJourney = () => {
    // One fresh reading as the journey starts, instead of polling faster.
    live.refresh?.();
    setTracking(true);
    setJourneyArrived(false);
    setDismissedAlert(null);
    setJourneyViewOpen(true);
    persistJourney(true);
  };

  const endJourney = () => {
    setTracking(false);
    setJourneyArrived(false);
    setDismissedAlert(null);
    setJourneyViewOpen(false);
    clearRunningJourney();
  };

  const closeJourneyView = () => {
    setJourneyViewOpen(false);
    persistJourney(false);
  };

  const resumeJourney = () => {
    setJourneyViewOpen(true);
    setResumeSignal((count) => count + 1);
    persistJourney(true);
  };

  // A running journey survives a reload or a trip to another page.
  const restoredRef = useRef(false);
  useEffect(() => {
    if (restoredRef.current) return;
    restoredRef.current = true;
    const saved = loadRunningJourney();
    if (!saved?.option) return;
    setJourney({ options: [saved.option], loading: false, error: null });
    setJourneyIndex(0);
    setTracking(true);
    setJourneyViewOpen(saved.viewOpen !== false);
    if (Array.isArray(saved.to)) setEndCoords(saved.to);
  }, []);

  // Getting to the destination ends the run on its own.
  useEffect(() => {
    if (!tracking || journeyArrived || !position || !endCoords) return;
    if (distanceMeters(position, { lat: endCoords[0], lng: endCoords[1] }) > 60) return;
    setJourneyArrived(true);
    setTracking(false);
    setDismissedAlert(null);
    clearRunningJourney();
  }, [tracking, journeyArrived, position?.lat, position?.lng, endCoords?.join(',')]);

  // The arrival note stays for a moment, then the map is the screen again.
  useEffect(() => {
    if (!journeyArrived) return undefined;
    const id = setTimeout(() => setJourneyArrived(false), 10000);
    return () => clearTimeout(id);
  }, [journeyArrived]);

  // The rider's bus is always drawn, even when it is further out than the radius.
  // It comes from the feed itself, not the animated position, so a smoother arrow
  // never re-clusters the map.
  const followedKey = tracked?.vehicle ? busKey(tracked.vehicle) : null;
  const mapVehicles = useMemo(() => {
    if (!isEdmonton) return NO_VEHICLES;
    if (!followedKey) return nearby.buses;
    const bus = live.vehicles.find((vehicle) => busKey(vehicle) === followedKey);
    if (!bus) return nearby.buses;
    return nearby.buses.some((vehicle) => busKey(vehicle) === followedKey)
      ? nearby.buses
      : [...nearby.buses, bus];
  }, [isEdmonton, nearby.buses, followedKey, live.vehicles]);

  // The road each visible bus is driving, so its marker follows the street.
  const busShapes = useBusShapes(mapVehicles, isEdmonton);

  // Buses on the same route and direction that sit together share one counted
  // marker, until the rider taps it open. The bus being followed always stays on
  // its own, so following keeps working.
  const [expandedClusters, setExpandedClusters] = useState(() => new Set());
  const busClusters = useMemo(
    () =>
      clusterVehicles(mapVehicles, {
        expanded: expandedClusters,
        keepSeparate: followedKey,
      }),
    [mapVehicles, expandedClusters, followedKey]
  );

  const expandCluster = (key) => {
    if (!key) return;
    setExpandedClusters((current) => {
      const next = new Set(current);
      next.add(key);
      // Only the groups opened recently are worth remembering.
      if (next.size > 30) next.delete(next.values().next().value);
      return next;
    });
  };

  // Pulling down on the transit page fixes the position again and re-plans the trip.
  const lastRefreshRef = useRef(refreshSignal);
  useEffect(() => {
    if (refreshSignal === lastRefreshRef.current) return;
    lastRefreshRef.current = refreshSignal;
    if (locationConsent.granted) requestOnce();
    if (endCoords) getRoute();
  }, [refreshSignal]); // eslint-disable-line

  // Every way to make the trip: the best one first, then the alternatives.
  const routeOptions = useMemo(() => {
    if (!routeData) return [];
    const alternatives = Array.isArray(routeData.alternatives) ? routeData.alternatives : [];
    return [routeData, ...alternatives];
  }, [routeData]);
  const activeRoute = routeOptions[selectedOption] || routeData || null;

  // Live position along the chosen route, refreshed as the rider moves.
  const track = useMemo(() => (navigating ? buildTrack(activeRoute) : null), [navigating, activeRoute]);
  const guidance = useMemo(
    () => (navigating ? buildGuidance(activeRoute, track, position, clock) : null),
    [navigating, activeRoute, track, position?.lat, position?.lng, clock]
  );
  const arrived = Boolean(navigating && guidance?.arrived);

  // A slow tick keeps time-based readings (a dropped GPS fix) honest while
  // guiding or following, with no request of any kind.
  useEffect(() => {
    if (!navigating && !tracking) return undefined;
    const id = setInterval(() => setClock(Date.now()), 15000);
    return () => clearInterval(id);
  }, [navigating, tracking]);

  // Read each new instruction aloud once, the way a navigation app does.
  useEffect(() => {
    if (!navigating) {
      resetVoice();
      return;
    }
    if (!guidance) return;
    if (guidance.arrived) {
      announce('You have arrived at your destination.', 'arrived');
      return;
    }
    announce(
      `${guidance.instruction}.${guidance.detail ? ` ${guidance.detail}.` : ''}`,
      `${guidance.instruction}|${guidance.detail || ''}`
    );
  }, [navigating, guidance?.instruction, guidance?.detail, guidance?.arrived, announce, resetVoice]);

  const startNavigation = (index = selectedOption) => {
    if (!routeOptions[index]) return;
    setSelectedOption(index);
    setClock(Date.now());
    setNavigating(true);
    setBannerDismissed(false);
    // Speaking inside the tap also unlocks audio on mobile browsers.
    announce(`Starting route guidance. ${formatMinutes(routeOptions[index].duration_minutes)} to your destination.`, `start-${Date.now()}`);
    if (!position) requestOnce();
  };

  const endNavigation = () => setNavigating(false);

  // Memoised so the map only redraws the route when a new one is calculated.
  const routePath = useMemo(() => activeRoute?.waypoints || [], [activeRoute]);
  const routeLegs = useMemo(() => activeRoute?.journey || [], [activeRoute]);
  // Both ends' closest stops share the map, nearest to the rider first, so the
  // closest options are the ones that get drawn when the list is capped.
  const mapStops = useMemo(() => {
    const all = [...destStops, ...stops].filter((stop) => isValidLatLng(stop?.lat, stop?.lng));
    if (!position) return all;
    return all.sort(
      (a, b) =>
        distanceMeters(position, { lat: a.lat, lng: a.lng }) -
        distanceMeters(position, { lat: b.lat, lng: b.lng })
    );
  }, [destStops, stops, position?.lat, position?.lng]);

  // A stable list, so the map's pins are not torn down and redrawn on every
  // render while a journey is being followed.
  const busStations = useMemo(() => activeRoute?.nearby_bus_stations || [], [activeRoute]);
  const destinationPoint = endCoords ? { lat: endCoords[0], lng: endCoords[1] } : null;
  // Only worth listing the destination's stops when it is not already next door.
  const showDestStops = Boolean(destinationPoint) && (!position || distanceMeters(position, destinationPoint) > 700);

  return (
    <>
      {/* Live Edmonton strip: service alerts, the open-data credit and the time
          of the last update, or one quiet line when the feed is down. */}
      {isEdmonton && (live.fetchedAt || live.unavailable) && (
        <EtsLiveStrip fetchedAt={live.fetchedAt} unavailable={live.unavailable} />
      )}

      <div className="space-y-2 px-3 pt-2">
        <ServiceAlertBanner
          alert={bannerAlert}
          onDismiss={() => setDismissedBanner((current) => [...current, bannerAlert?.id])}
          onOpen={serviceAlerts.openDialog}
        />
        <JourneySearch
          start={effectiveStart}
          startNote={
            !start && locationUnavailable && city
              ? t('nearby.noLocation', { city })
              : null
          }
          onUseLocation={locateStart}
          locatingStart={startCapturing || locating}
          locateLabel={t('nearby.locate')}
          onChangeStart={() => setStartSheet(true)}
          value={toQuery}
          onChange={setToQuery}
          suggestions={toSuggestions}
          searching={toSearching}
          onPick={chooseDestination}
          onSubmit={() => planJourneyTo()}
          loading={journey.loading}
          disabled={!isEdmonton}
          timeLabel={timeChoiceLabel(timeChoice, lang, t, edmontonNow())}
          timeAria={t('journey.time.open')}
          onOpenTime={() => setTimeSheet(true)}
          note={
            isEdmonton
              ? 'Planned from the City of Edmonton schedule, with live bus positions when a bus is reporting.'
              : 'Journey planning uses the Edmonton schedule. Choose Edmonton above to plan a trip.'
          }
        />

        <SavedJourneys
          journeys={savedJourneys}
          onPick={openSavedJourney}
          onRemind={setRemindJourney}
          onRemove={forgetSavedJourney}
        />

        {(journey.loading ||
          journey.error ||
          (journey.options[journeyIndex] && journeyViewOpen)) && (
          <section className="rounded-2xl border border-border/60 bg-card p-3">
            {journey.loading && (
              <p className="flex items-center gap-2 text-[11px] font-semibold text-muted-foreground">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
                Planning your journey…
              </p>
            )}
            {!journey.loading && journey.error && (
              <p className="text-[11px] leading-snug text-muted-foreground">{journey.error}</p>
            )}
            {!journey.loading && journey.options[journeyIndex] && journeyViewOpen && (
              <JourneyDetail
                option={journey.options[journeyIndex]}
                vehicles={trackingVehicles}
                feedAt={live.fetchedAt}
                onBack={() => setOptionsOpen(true)}
                onClose={closeJourneyView}
                started={tracking}
                tracked={tracked}
                passenger={position}
                destination={destinationPoint}
                arrived={journeyArrived}
                resumeSignal={resumeSignal}
                focusStop={currentStopIndex}
                onEnd={endJourney}
              />
            )}
          </section>
        )}
      </div>

    <div
      className={cn(
        'flex flex-col overflow-hidden md:flex-row',
        embedded
          ? 'rounded-2xl border border-border/50 md:h-[clamp(480px,72dvh,680px)]'
          : 'md:h-[calc(100dvh-4rem)] md:min-h-[500px]'
      )}
    >
      {/* Map first on mobile, at full height, so nothing covers the rider's position */}
      <div
        className={cn(
          'relative order-1 w-full md:order-2 md:h-full md:w-3/4',
          embedded ? 'h-[clamp(300px,45dvh,420px)]' : 'h-[clamp(320px,58dvh,720px)]'
        )}
      >
        {locationConsent.pending && (!embedded || autoLocate) && (
          <LocationConsent
            className="absolute inset-x-3 top-3 z-20 bg-card shadow-lg"
            onAllow={locationConsent.accept}
            onDecline={locationConsent.decline}
          />
        )}
        <SmartMap
          userPosition={position}
          accuracy={accuracy}
          heading={Number.isFinite(compass.heading) ? compass.heading : heading}
          tilt={compass.tilt}
          needsCompass={compass.needsPermission}
          onEnableCompass={compass.requestPermission}
          startCoords={startCoords}
          endCoords={endCoords}
          routePath={routePath}
          routeLegs={routeLegs}
          nearbyStops={mapStops}
          busStations={busStations}
          showStops={stopsVisible}
          stopsPinned={showStops}
          stopsLoading={stopsLoading || etsStops.loading}
          onToggleStops={toggleStops}
          onZoomChange={setMapZoom}
          onPickDestination={pickDestination}
          onStopSelect={walkToStop}
          onPinSelect={(pin) => {
            setSelectedPin(pin);
            setSelectedBusKey(null);
          }}
          onVehicleSelect={(vehicle) => {
            setSelectedBusKey(busKey(vehicle));
            setSelectedPin(null);
          }}
          liveVehicles={mapVehicles}
          busClusters={busClusters}
          onClusterExpand={expandCluster}
          busShapes={busShapes}
          indexStops={isEdmonton ? etsStops.stops : NO_STOPS}
          routeShape={isEdmonton ? routeShape.shape : NO_SHAPE}
          focus={mapFocus}
          onLocate={requestOnce}
          locating={locating}
          navigating={navigating}
          tracking={tracking}
          followBusKey={followedKey}
          onFollowMove={setFollowPos}
        />
        {railOpen && journey.options[journeyIndex] && (
          <JourneyMapRail
            option={journey.options[journeyIndex]}
            vehicles={trackingVehicles}
            feedAt={live.fetchedAt}
            onClose={() => setRailOpen(false)}
            onSelectStop={(stop) => {
              if (!Number.isFinite(stop?.lat) || !Number.isFinite(stop?.lng)) return;
              setMapFocus({ lat: stop.lat, lng: stop.lng, zoom: 17, id: Date.now() });
            }}
          />
        )}
        {isEdmonton && nearCenter && !locationConsent.pending && (
          <BusRadiusControl
            value={busRadius}
            onChange={setBusRadius}
            count={nearby.count}
            widened={nearby.widened}
            shownRadius={nearby.shownRadius}
            className="absolute left-3 z-10"
            style={{ bottom: 'calc(3.75rem + env(safe-area-inset-bottom))' }}
          />
        )}
        {isEdmonton && (
          <AlertsButton
            count={live.alerts?.length || 0}
            onClick={serviceAlerts.openDialog}
            className="absolute right-3 z-10"
            style={{ bottom: 'calc(9.25rem + env(safe-area-inset-bottom))' }}
          />
        )}
        {selectedPin && (
          <MapPinCard
            pin={selectedPin}
            distanceLabel={pinDistance}
            onClose={() => setSelectedPin(null)}
            onDirections={() => applyAsDestination(selectedPin)}
            onWalk={selectedPin.stop ? () => walkToStop(selectedPin.stop) : null}
          />
        )}
        {selectedBus && <LiveBusCard bus={selectedBus} onClose={() => setSelectedBusKey(null)} />}
        <TransitAppPromo />
        <JourneyAlert
          alert={tracked?.alert && tracked.alert.kind !== dismissedAlert ? tracked.alert : null}
          onDismiss={() => setDismissedAlert(tracked?.alert?.kind || null)}
        />
        <JourneyProgress
          navigating={navigating}
          arrived={arrived}
          guidance={guidance}
          route={activeRoute}
        />
        {!bannerDismissed && (
          <NavigationBanner
            route={activeRoute}
            guidance={guidance}
            navigating={navigating}
            arrived={arrived}
            onStart={() => startNavigation()}
            onEnd={endNavigation}
            onDismiss={() => setBannerDismissed(true)}
            canStart={Boolean(position)}
            heading={Number.isFinite(compass.heading) ? compass.heading : heading}
            voiceOn={voiceOn}
            voiceSupported={voiceSupported}
            onToggleVoice={toggleVoice}
          />
        )}
        {navigating && bannerDismissed && (
          <button
            onClick={() => setBannerDismissed(false)}
            className="absolute left-1/2 z-20 -translate-x-1/2 rounded-full border border-border/60 bg-card/95 px-3.5 py-2 text-[11px] font-bold text-foreground shadow-lg backdrop-blur"
            style={{ bottom: 'calc(4.75rem + env(safe-area-inset-bottom))' }}
          >
            Show journey
          </button>
        )}
      </div>

      <aside
        id="transit-directions"
        className="order-2 w-full border-t border-border/50 bg-card md:order-1 md:h-full md:w-1/4 md:overflow-y-auto md:border-r md:border-t-0"
      >
        <div className="space-y-4 p-4">
          <TransitControlPanel
            startInput={startInput}
            startSuggestions={startSuggestions}
            showStartSuggestions={showStartSuggestions}
            onStartChange={handleStartChange}
            onStartFocus={() => startSuggestions.length > 0 && setShowStartSuggestions(true)}
            onStartSelect={handleStartSelect}
            endInput={endInput}
            endSuggestions={endSuggestions}
            showEndSuggestions={showEndSuggestions}
            onEndChange={handleEndChange}
            onEndFocus={() => endSuggestions.length > 0 && setShowEndSuggestions(true)}
            onEndSelect={handleEndSelect}
            modes={MODES}
            selectedMode={selectedMode}
            onModeChange={setSelectedMode}
            onSubmit={() => getRoute()}
            routeLoading={routeLoading}
            canSubmit={Boolean(endInput || endCoords) && Boolean(startCoords || position)}
            myAddress={myAddress}
            myPostal={myPostal}
            accuracy={accuracy}
            locating={locating}
            resolvingAddress={resolvingAddress}
            locationError={locationError || error}
            hasPosition={Boolean(position)}
            locationConfirmed={locationConfirmed}
            onLocate={requestOnce}
            onUseMyLocation={useMyLocation}
            routeData={activeRoute}
            busStations={activeRoute?.nearby_bus_stations || []}
            startLabel={startInput}
            endLabel={endInput}
            routeOptions={routeOptions}
            selectedOption={selectedOption}
            onSelectOption={setSelectedOption}
            onStartNavigation={startNavigation}
            navigating={navigating}
          />

          <LocationStatusBar
            band={accuracyBand(accuracy)}
            accuracy={accuracy}
            lastFixAt={lastFixAt}
            status={status}
            onRefresh={requestOnce}
          />

          <NearbyTransitPanel
            stops={stops}
            loading={stopsLoading}
            error={stopsError}
            center={position}
            onWalkTo={walkToStop}
            title="Nearest bus stops"
          />

          {showDestStops && (
            <NearbyTransitPanel
              stops={destStops}
              loading={destStopsLoading}
              error={destStopsError}
              center={destinationPoint}
              onWalkTo={walkToStop}
              title="Stops near your destination"
              idleText=""
            />
          )}
        </div>
      </aside>
    </div>

      {tracking && !journeyViewOpen && journey.options[journeyIndex] && (
        <JourneyResumePill
          routeShort={tracked?.board?.route_short || ''}
          minutes={tracked?.state?.live ? tracked.state.remainingMinutes : tracked?.ride?.minutes || 0}
          color={tracked?.board?.route_color}
          onResume={resumeJourney}
        />
      )}

      {journey.options[journeyIndex] && (
        <JourneyBottomBar
          option={journey.options[journeyIndex]}
          started={tracking}
          saved={journeySaved}
          onStart={startJourney}
          onSave={() => setSaveOpen(true)}
        />
      )}

      <RouteOptionsScreen
        open={optionsOpen}
        onClose={() => setOptionsOpen(false)}
        options={journey.options}
        selectedSig={journey.options[journeyIndex]?.sig}
        loading={journey.loading}
        onSelect={(option) => {
          const index = journey.options.indexOf(option);
          if (index >= 0) setJourneyIndex(index);
          setJourneySaved(false);
          setDismissedAlert(null);
          setRailOpen(true);
          setOptionsOpen(false);
        }}
        timeLabel={timeChoiceLabel(timeChoice, lang, t, edmontonNow())}
        onOpenTime={() => setTimeSheet(true)}
      />

      <ServiceAlertDialog
        open={serviceAlerts.open}
        alerts={serviceAlerts.alerts}
        onClose={serviceAlerts.close}
        onRouteSelect={(routeId) => {
          setSelectedRoute((current) => (current === routeId ? null : routeId));
          serviceAlerts.close();
        }}
      />

      <StartPointSheet
        open={startSheet}
        onClose={() => setStartSheet(false)}
        onPick={pickStart}
        city={city}
        province={province}
      />

      <JourneyTimeSheet
        open={timeSheet}
        value={timeChoice}
        onClose={() => setTimeSheet(false)}
        onApply={(next) => {
          setTimeChoice(next);
          setTimeSheet(false);
          planJourneyTo(undefined, next);
        }}
      />

      <SaveJourneyDialog
        open={saveOpen}
        onOpenChange={setSaveOpen}
        suggestion={endInput || 'My journey'}
        onSave={saveCurrentJourney}
      />

      <JourneyReminderDialog
        open={Boolean(remindJourney)}
        onOpenChange={(open) => !open && setRemindJourney(null)}
        journey={remindJourney}
        onReplan={() => openSavedJourney(remindJourney)}
      />
    </>
  );
}