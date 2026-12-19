// While a journey runs and its view is closed, this is the way back into it.
export default function JourneyResumePill({ routeShort, minutes, color, onResume }) {
  return (
    <button
      type="button"
      onClick={onResume}
      className="fixed bottom-[calc(7.5rem+env(safe-area-inset-bottom))] left-1/2 z-40 flex -translate-x-1/2 items-center gap-2 rounded-full border border-border/60 bg-card/95 px-3 py-2 shadow-lg backdrop-blur transition-transform active:scale-95 md:bottom-[4.75rem]"
    >
      <span
        className="rounded px-1.5 py-0.5 text-[11px] font-bold text-white"
        style={{ backgroundColor: color || '#0f766e' }}
      >
        {routeShort}
      </span>
      <span className="whitespace-nowrap text-[13px] font-semibold text-foreground">
        {minutes} min to get off
      </span>
      <span className="text-[13px] font-bold text-primary">Resume</span>
    </button>
  );
}