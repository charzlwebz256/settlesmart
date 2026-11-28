import { useState } from 'react';
import { Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import AnalyticsInsightsDialog from '@/components/analytics/AnalyticsInsightsDialog';

/**
 * Nexa's reading of the dashboard lives behind View details: the compact card
 * stays out of the way, the dialog holds the explanation and the follow-ups.
 */
export default function AnalyticsInsights({ summary, rangeLabel, province, city, onProvince, onCity }) {
  const [open, setOpen] = useState(false);

  return (
    <section className="rounded-2xl border border-primary/25 bg-primary/[0.04] p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <span className="mt-0.5 flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg bg-primary/15 text-primary">
            <Sparkles className="h-4 w-4" />
          </span>
          <div>
            <h2 className="font-heading text-sm font-bold">Nexa explains these numbers</h2>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              What the figures for {rangeLabel} mean, and answers to your own follow-up questions.
            </p>
          </div>
        </div>
        <Button size="sm" className="gap-1.5 rounded-xl" onClick={() => setOpen(true)} disabled={!summary}>
          <Sparkles className="h-3.5 w-3.5" /> View details
        </Button>
      </div>

      <AnalyticsInsightsDialog
        open={open}
        onOpenChange={setOpen}
        summary={summary}
        rangeLabel={rangeLabel}
        province={province}
        city={city}
        onProvince={onProvince}
        onCity={onCity}
      />
    </section>
  );
}