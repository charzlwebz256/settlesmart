import { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { useAuth } from '@/lib/AuthContext';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Flag, Loader2, RotateCcw } from 'lucide-react';
import { cn } from '@/lib/utils';

const ISSUE_LABELS = {
  wrong_phone: 'Wrong phone',
  wrong_address: 'Wrong address',
  wrong_hours: 'Wrong hours',
  permanently_closed: 'Permanently closed',
  wrong_website: 'Wrong website',
  other: 'Other',
};

const STATUS_STYLES = {
  new: 'bg-amber-500/15 text-amber-900 dark:text-amber-200 border-0',
  reviewing: 'bg-blue-500/15 text-blue-800 dark:text-blue-200 border-0',
  fixed: 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-200 border-0',
};

// The stored values stay as they are; the dashboard shows them in plain words.
const STATUS_LABELS = {
  new: 'New',
  reviewing: 'In progress',
  fixed: 'Resolved',
};

function formatDate(value) {
  if (!value) return '—';
  try {
    return new Date(value).toLocaleDateString('en-CA', { year: 'numeric', month: 'short', day: 'numeric' });
  } catch (_e) {
    return value;
  }
}

// Owner-only: what people report about the listings, newest first.
export default function ListingReportsSection() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [busyId, setBusyId] = useState(null);

  const { data: reports = [], isLoading, isError, refetch } = useQuery({
    queryKey: ['listingReports'],
    queryFn: () => base44.entities.ListingReport.list('-created_date', 100),
    initialData: [],
  });

  // Open means still waiting for a fix.
  const openByListing = useMemo(() => {
    const map = {};
    reports
      .filter((report) => report.status !== 'fixed')
      .forEach((report) => {
        const key = report.listing_id || report.listing_name;
        if (!map[key]) map[key] = { name: report.listing_name || key, count: 0 };
        map[key].count += 1;
      });
    return Object.values(map).sort((a, b) => b.count - a.count);
  }, [reports]);

  const setStatus = async (report, status) => {
    setBusyId(report.id);
    try {
      await base44.entities.ListingReport.update(report.id, {
        status,
        resolved_at: status === 'fixed' ? new Date().toISOString() : null,
        resolved_by: status === 'fixed' ? (user?.email || 'admin') : '',
      });
      queryClient.invalidateQueries({ queryKey: ['listingReports'] });
      refetch();
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section className="rounded-2xl border border-border/50 bg-card p-4">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="font-heading text-sm font-bold">Listing reports</h2>
          <p className="mt-0.5 text-[11px] text-muted-foreground">
            What people told us is wrong with a listing. Reports carry no name or email.
          </p>
        </div>
        <Badge variant="outline" className="text-[10px] font-semibold">
          {openByListing.reduce((sum, row) => sum + row.count, 0)} open
        </Badge>
      </div>

      {openByListing.length > 0 && (
        <div className="mb-3 flex flex-wrap gap-1.5">
          {openByListing.slice(0, 12).map((row) => (
            <span
              key={row.name}
              className="inline-flex items-center gap-1 rounded-full border border-border/60 px-2.5 py-1 text-[10px] font-semibold text-foreground"
            >
              {row.name}
              <span className="rounded-full bg-primary/10 px-1.5 text-primary">{row.count}</span>
            </span>
          ))}
        </div>
      )}

      {isLoading ? (
        <div className="flex justify-center py-8">
          <Loader2 aria-hidden="true" className="h-5 w-5 animate-spin text-primary" />
        </div>
      ) : isError ? (
        <div className="py-6 text-center">
          <p className="text-xs text-muted-foreground">The reports could not be loaded.</p>
          <Button variant="outline" size="sm" className="mt-2 gap-1.5 rounded-xl" onClick={() => refetch()}>
            <RotateCcw aria-hidden="true" className="h-3.5 w-3.5" /> Try again
          </Button>
        </div>
      ) : reports.length === 0 ? (
        <p className="py-6 text-center text-xs text-muted-foreground">
          No listing has been reported yet.
        </p>
      ) : (
        <ul className="divide-y divide-border/40">
          {reports.map((report) => (
            <li key={report.id} className="py-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
                    <Flag aria-hidden="true" className="h-3.5 w-3.5 flex-shrink-0 text-primary/70" />
                    {report.listing_name}
                  </p>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">
                    {ISSUE_LABELS[report.issue_type] || report.issue_type}
                    {' · '}
                    {formatDate(report.created_date)}
                    {report.page_path ? ` · ${report.page_path}` : ''}
                  </p>
                  {report.details && (
                    <p className="mt-1 text-xs leading-relaxed text-foreground">{report.details}</p>
                  )}
                  {report.status === 'fixed' && (
                    <p className="mt-1 text-[10px] text-muted-foreground">
                      Resolved {formatDate(report.resolved_at)}
                      {report.resolved_by ? ` by ${report.resolved_by}` : ''}
                    </p>
                  )}
                </div>
                <div className="flex flex-shrink-0 flex-wrap items-center gap-1.5">
                  <Badge className={cn('text-[10px] font-bold', STATUS_STYLES[report.status])}>
                    {STATUS_LABELS[report.status] || report.status}
                  </Badge>
                  {report.status !== 'reviewing' && report.status !== 'fixed' && (
                    <Button size="sm" variant="outline" className="h-7 rounded-lg px-2 text-[10px]" disabled={busyId === report.id} onClick={() => setStatus(report, 'reviewing')}>
                      In progress
                    </Button>
                  )}
                  {report.status !== 'fixed' && (
                    <Button size="sm" className="h-7 rounded-lg px-2 text-[10px]" disabled={busyId === report.id} onClick={() => setStatus(report, 'fixed')}>
                      Resolve
                    </Button>
                  )}
                  {report.status === 'fixed' && (
                    <Button size="sm" variant="outline" className="h-7 rounded-lg px-2 text-[10px]" disabled={busyId === report.id} onClick={() => setStatus(report, 'new')}>
                      Reopen
                    </Button>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}