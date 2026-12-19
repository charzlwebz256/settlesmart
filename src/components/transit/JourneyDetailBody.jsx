import JourneyWalkRow from './JourneyWalkRow';
import JourneyBoardRow from './JourneyBoardRow';
import JourneyRideRow from './JourneyRideRow';
import { findLiveVehicle } from '@/lib/journeyLive';
import { journeyLegPoints } from '@/lib/journeyMap';
import { useLanguage } from '@/lib/i18n/LanguageProvider';

// The journey, leg by leg: the walk to the stop, where to get on, the ride with
// every stop, and the walk at the other end.
export default function JourneyDetailBody({
  option,
  vehicles,
  feedAt,
  following,
  startPoint,
  endPoint,
  legRefs,
  alternatives,
  onPickAlternative,
}) {
  const { t } = useLanguage();
  if (!option) return null;
  const points = journeyLegPoints(option, startPoint, endPoint);

  return (
    <div className="space-y-2">
      {option.legs.map((leg, index) => {
        const register = (node) => {
          legRefs.current[index] = node;
        };
        if (leg.kind === 'walk') {
          return (
            <JourneyWalkRow
              key={`w-${index}`}
              rowRef={register}
              leg={leg}
              fromPoint={points[index]?.from}
              toPoint={points[index]?.to}
            />
          );
        }
        if (leg.kind === 'board') {
          return (
            <JourneyBoardRow
              key={`b-${index}`}
              rowRef={register}
              leg={leg}
              live={Boolean(findLiveVehicle(leg, vehicles, feedAt))}
            />
          );
        }
        return (
          <JourneyRideRow
            key={`r-${index}`}
            rowRef={register}
            leg={leg}
            vehicles={vehicles}
            feedAt={feedAt}
            following={following}
          />
        );
      })}

      {alternatives?.length > 1 && (
        <div className="space-y-1 border-t border-border/50 pt-2">
          <p className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
            {t('journey.otherTimes')}
          </p>
          {alternatives.map((alternative, index) =>
            alternative.sig === option.sig ? null : (
              <button
                key={alternative.sig || index}
                type="button"
                onClick={() => onPickAlternative(index)}
                className="flex w-full items-center justify-between gap-2 rounded-lg px-1 py-1 text-left text-[11px] transition-colors hover:bg-muted"
              >
                <span className="truncate text-muted-foreground">
                  {alternative.legs
                    .filter((leg) => leg.kind === 'board')
                    .map((leg) => leg.route_short)
                    .join(' → ') || 'Walk'}
                </span>
                <span className="flex-shrink-0 font-semibold text-foreground">
                  {alternative.arrive_at} · {alternative.total_minutes} min
                </span>
              </button>
            )
          )}
        </div>
      )}
    </div>
  );
}