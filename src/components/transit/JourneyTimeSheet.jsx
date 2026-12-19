import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useLanguage } from '@/lib/i18n/LanguageProvider';
import useOverlayFocus from '@/hooks/useOverlayFocus';
import { cn } from '@/lib/utils';
import { dateKeyPlus, daysBetween, edmontonNow } from '@/lib/edmontonTime';
import { journeyDateLabel } from '@/lib/journeyTime';
import TimeWheel, { WHEEL_ITEM_H } from '@/components/transit/TimeWheel';

const MODES = ['leave', 'arrive', 'last'];
const MAX_DAYS = 30;
const EVENING_S = 20 * 60 * 60;
const HOURS = Array.from({ length: 24 }, (_, index) => index);
const MINUTES = Array.from({ length: 60 }, (_, index) => index);
const FIVE_MINUTES = MINUTES.filter((minute) => minute % 5 === 0);

// Choose when the journey runs: leave at a time, arrive by a time, or the last
// departures of the day. Nothing changes until Set is pressed.
export default function JourneyTimeSheet({ open, value, onClose, onApply }) {
  const { t, lang } = useLanguage();
  const panel = useRef(null);
  const today = edmontonNow().dateKey;
  const [mode, setMode] = useState(value.mode);
  const [seconds, setSeconds] = useState(value.seconds);
  const [dateKey, setDateKey] = useState(value.dateKey);
  const [isNow, setIsNow] = useState(value.isNow);
  const [step, setStep] = useState(1);

  // Every open starts from the choice already in force.
  useEffect(() => {
    if (!open) return;
    // "Leave now" opens on the real current time, not on when the page loaded.
    const now = edmontonNow();
    const base = value.isNow ? now.seconds : value.seconds;
    const openMinute = Math.floor((base % 3600) / 60);
    setMode(value.mode);
    setSeconds(
      step === 5
        ? Math.floor(base / 3600) * 3600 + Math.min(55, Math.round(openMinute / 5) * 5) * 60
        : base
    );
    setDateKey(value.isNow ? now.dateKey : value.dateKey);
    setIsNow(value.isNow);
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  useOverlayFocus(open, panel, { onClose });

  if (!open) return null;

  const hour = Math.floor(seconds / 3600);
  const minute = Math.floor((seconds % 3600) / 60);
  const minutes = step === 5 ? FIVE_MINUTES : MINUTES;
  const dayOffset = daysBetween(today, dateKey);

  const setTime = (nextHour, nextMinute) => {
    setSeconds(nextHour * 3600 + nextMinute * 60);
    setIsNow(false);
  };

  const chooseMode = (next) => {
    setMode(next);
    // The last departures are an evening question: start the wheel there.
    if (next === 'last' && seconds < EVENING_S) {
      setSeconds(EVENING_S);
      setIsNow(false);
    }
    // Arriving "now" is already too late, so the wheel starts half an hour out.
    if (next === 'arrive' && isNow) {
      setSeconds(Math.min(24 * 3600 - 60, edmontonNow().seconds + 30 * 60));
      setIsNow(false);
    }
  };

  const changeDate = (delta) => {
    setDateKey(dateKeyPlus(dateKey, delta));
    setIsNow(false);
  };

  const toggleStep = () => {
    if (step === 1) {
      const snapped = Math.round(minute / 5) * 5;
      setSeconds(hour * 3600 + (snapped === 60 ? 55 : snapped) * 60);
      setStep(5);
      setIsNow(false);
    } else {
      setStep(1);
    }
  };

  const reset = () => {
    const now = edmontonNow();
    const hourNow = Math.floor(now.seconds / 3600);
    const minuteNow = Math.floor((now.seconds % 3600) / 60);
    const snapped = step === 5 ? Math.min(55, Math.round(minuteNow / 5) * 5) : minuteNow;
    setSeconds(hourNow * 3600 + snapped * 60);
    setDateKey(now.dateKey);
    setIsNow(true);
  };

  const tabKeys = (event, index) => {
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
    event.preventDefault();
    const next = (index + (event.key === 'ArrowRight' ? 1 : MODES.length - 1)) % MODES.length;
    chooseMode(MODES[next]);
    document.getElementById(`journey-time-tab-${MODES[next]}`)?.focus();
  };

  return (
    <div className="fixed inset-0 z-[1200]" role="dialog" aria-modal="true" aria-label={t('journey.time.title')}>
      <button
        type="button"
        tabIndex={-1}
        aria-hidden="true"
        onClick={onClose}
        className="absolute inset-0 bg-black/50"
      />
      <div
        ref={panel}
        className="absolute inset-x-0 bottom-0 max-h-[92dvh] overflow-y-auto rounded-t-3xl border-t border-border/60 bg-card px-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3 shadow-2xl"
      >
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-border" aria-hidden="true" />

        <div className="flex items-center justify-between gap-2">
          <h2 className="font-heading text-base font-bold text-foreground">{t('journey.time.title')}</h2>
          <button
            type="button"
            onClick={toggleStep}
            aria-pressed={step === 5}
            className={cn(
              'h-11 rounded-lg border px-2.5 text-[11px] font-bold transition-colors',
              step === 5
                ? 'border-primary bg-primary/10 text-primary'
                : 'border-border text-muted-foreground hover:text-foreground'
            )}
          >
            {t('journey.time.step')}
          </button>
        </div>

        <div role="tablist" aria-label={t('journey.time.title')} className="mt-3 flex gap-1 rounded-xl bg-muted p-1">
          {MODES.map((item, index) => (
            <button
              key={item}
              id={`journey-time-tab-${item}`}
              type="button"
              role="tab"
              aria-selected={mode === item}
              onClick={() => chooseMode(item)}
              onKeyDown={(event) => tabKeys(event, index)}
              className={cn(
                'h-11 flex-1 rounded-lg text-[13px] font-semibold transition-colors',
                mode === item
                  ? 'bg-primary text-primary-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              {t(`journey.time.${item}`)}
            </button>
          ))}
        </div>

        <div className="mt-3 flex gap-2 px-1">
          <span className="flex-1 text-center text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
            {t('journey.time.hours')}
          </span>
          <span className="flex-1 text-center text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
            {t('journey.time.minutes')}
          </span>
        </div>

        <div className="relative mt-1">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 z-10 rounded-xl border-y border-primary/40 bg-primary/10"
            style={{ top: 2 * WHEEL_ITEM_H, height: WHEEL_ITEM_H }}
          />
          <div className="flex gap-2">
            <TimeWheel
              label={t('journey.time.hourWheel')}
              values={HOURS}
              value={hour}
              onChange={(next) => setTime(next, minute)}
              format={(item) => String(item).padStart(2, '0')}
            />
            <TimeWheel
              label={t('journey.time.minuteWheel')}
              values={minutes}
              value={minutes.includes(minute) ? minute : minutes[0]}
              onChange={(next) => setTime(hour, next)}
              format={(item) => String(item).padStart(2, '0')}
            />
          </div>
        </div>

        <div className="mt-2 flex items-center justify-between gap-2 rounded-xl border border-border/60 bg-background p-1">
          <button
            type="button"
            onClick={() => changeDate(-1)}
            disabled={dayOffset <= 0}
            aria-label={t('journey.time.previousDay')}
            className="flex h-11 w-11 items-center justify-center rounded-lg text-foreground transition-colors hover:bg-muted disabled:opacity-40"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <p className="flex-1 text-center text-[13px] font-semibold text-foreground">
            {journeyDateLabel(dateKey, today, lang, t)}
          </p>
          <button
            type="button"
            onClick={() => changeDate(1)}
            disabled={dayOffset >= MAX_DAYS}
            aria-label={t('journey.time.nextDay')}
            className="flex h-11 w-11 items-center justify-center rounded-lg text-foreground transition-colors hover:bg-muted disabled:opacity-40"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        <button
          type="button"
          onClick={reset}
          className="mx-auto mt-3 block min-h-[44px] px-3 text-[13px] font-semibold text-primary underline-offset-4 hover:underline"
        >
          {t('journey.time.reset')}
        </button>

        <div className="sticky bottom-0 mt-1 flex gap-2 bg-card pt-2">
          <button
            type="button"
            onClick={onClose}
            className="h-11 flex-1 rounded-xl border border-border bg-card text-sm font-semibold text-foreground transition-colors hover:bg-muted"
          >
            {t('common.cancel')}
          </button>
          <button
            type="button"
            onClick={() => onApply({ mode, seconds, dateKey, isNow })}
            className="h-11 flex-1 rounded-xl bg-primary text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
          >
            {t('journey.time.set')}
          </button>
        </div>
      </div>
    </div>
  );
}