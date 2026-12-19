import { clockLabel, daysBetween } from '@/lib/edmontonTime';

// Today, Tomorrow, or a date like "Sat 20 Dec", read in the app's language.
export function journeyDateLabel(dateKey, todayKey, lang, t) {
  const offset = daysBetween(todayKey, dateKey);
  if (offset === 0) return t('journey.time.today');
  if (offset === 1) return t('journey.time.tomorrow');
  return new Date(`${dateKey}T12:00:00Z`).toLocaleDateString(lang, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });
}

// The choice in one line on the From and To rows, so it is readable without
// opening the sheet again.
export function timeChoiceLabel(choice, lang, t, now) {
  const clock = clockLabel(choice.isNow ? now.seconds : choice.seconds);
  const day =
    choice.isNow || choice.dateKey === now.dateKey
      ? ''
      : ` · ${journeyDateLabel(choice.dateKey, now.dateKey, lang, t)}`;

  if (choice.mode === 'arrive') return `${t('journey.time.arriveBy')} ${clock}${day}`;
  if (choice.mode === 'last') {
    return choice.isNow ? t('journey.time.lastTonight') : `${t('journey.time.lastDepartures')} ${clock}${day}`;
  }
  if (choice.isNow) return `${t('journey.time.leaveNow')}, ${clock}`;
  return `${t('journey.time.leaveAt')} ${clock}${day}`;
}