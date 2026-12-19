import { BadgeCheck, ShieldAlert } from 'lucide-react';

// Tells the reader whether a story's source is a recognised publisher and the
// link really points at that publisher's own site.
export default function VerifiedSourceBadge({ verified }) {
  if (verified) {
    return (
      <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-500/10 border border-emerald-400/40 px-1.5 py-0.5 rounded-md">
        <BadgeCheck className="w-3 h-3" /> Verified source
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-muted-foreground bg-muted border border-border/60 px-1.5 py-0.5 rounded-md">
      <ShieldAlert className="w-3 h-3" /> Source not verified
    </span>
  );
}