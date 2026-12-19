import { useState } from 'react';
import { Flag } from 'lucide-react';
import { useLanguage } from '@/lib/i18n/LanguageProvider';
import { cn } from '@/lib/utils';
import ListingReportDialog from './ListingReportDialog';

// The one action every listing carries: report what is wrong with it.
export default function ReportListingButton({ listing, className, label }) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);

  if (!listing || !listing.name) return null;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={cn(
          'inline-flex min-h-[32px] items-center gap-1 text-[11px] font-semibold text-muted-foreground transition-colors hover:text-primary',
          className
        )}
      >
        <Flag aria-hidden="true" className="h-3 w-3" />
        {label || t('report.action')}
      </button>
      <ListingReportDialog open={open} onOpenChange={setOpen} listing={listing} />
    </>
  );
}