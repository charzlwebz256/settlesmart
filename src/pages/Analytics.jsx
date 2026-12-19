import { useMemo, useRef, useState } from 'react';
import { useAuth } from '@/lib/AuthContext';
import { useAnalyticsData } from '@/hooks/useAnalyticsData';
import AnalyticsControls from '@/components/analytics/AnalyticsControls';
import KpiCard from '@/components/analytics/KpiCard';
import TrendChart from '@/components/analytics/TrendChart';
import DistributionChart from '@/components/analytics/DistributionChart';
import AnalyticsInsights from '@/components/analytics/AnalyticsInsights';
import ListingReportsSection from '@/components/admin/ListingReportsSection';
import { exportCsv, exportPdf, exportChartsPdf } from '@/lib/analyticsExport';
import { colorForName } from '@/lib/chartColors';
import { AlertTriangle, BarChart3, Lock, RotateCcw, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { PROVINCES } from '@/data/canadaLocations';

const pct = (part, whole) => (whole ? Math.round((part / whole) * 100) : null);

const DAY = 24 * 60 * 60 * 1000;

const CHART_DEFS = [
  { key: 'registrations', title: 'New registrations per day', legend: 'Teal area: accounts created on each day of the selected period.' },
  { key: 'visits', title: 'Page visits per day', legend: 'Blue area: pages opened on each day of the selected period.' },
  { key: 'usersByProvince', title: 'Users by province', legend: 'Each province keeps its own colour across every chart. Tap a name to filter the dashboard.' },
  { key: 'usersByCity', title: 'Users by city', legend: 'Each city has its own colour. Tap a city to filter the dashboard to it.' },
  { key: 'status', title: 'Directory verification status', legend: 'Verified, needs review, inactive and pending records, each in its own colour.' },
  { key: 'resourcesByProvince', title: 'Resources by province', legend: 'Directory records per province, coloured by province.' },
  { key: 'categories', title: 'Settlement steps by category', legend: 'Number of checklist steps stored in each settlement category.' },
  { key: 'tasks', title: 'Completed versus pending steps', legend: 'Green: completed. Amber: still pending.' },
  { key: 'jobs', title: 'Job applications by status', legend: 'Applications tracked in the job tracker, by their current status.' },
];

function resolveRange(rangeId, custom) {
  const end = new Date();
  end.setHours(23, 59, 59, 999);
  if (rangeId === 'custom') {
    const start = custom.from ? new Date(`${custom.from}T00:00:00`) : new Date(Date.now() - 30 * DAY);
    const endDate = custom.to ? new Date(`${custom.to}T23:59:59`) : end;
    return { start, end: endDate };
  }
  const days = Number(rangeId) || 30;
  return { start: new Date(Date.now() - days * DAY), end };
}

function rangeLabelOf(range) {
  const fmt = (date) => date.toLocaleDateString('en-CA', { year: 'numeric', month: 'short', day: 'numeric' });
  return `${fmt(range.start)} – ${fmt(range.end)}`;
}

function Section({ title, description, children, actions }) {
  return (
    <section className="rounded-2xl border border-border/50 bg-card p-4">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="font-heading text-sm font-bold">{title}</h2>
          {description && <p className="mt-0.5 text-[11px] text-muted-foreground">{description}</p>}
        </div>
        {actions}
      </div>
      {children}
    </section>
  );
}

function Table({ columns, rows, empty }) {
  if (!rows || rows.length === 0) {
    return <p className="py-6 text-center text-xs text-muted-foreground">{empty}</p>;
  }
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-xs">
        <thead>
          <tr className="border-b border-border/50 text-[10px] uppercase tracking-wide text-muted-foreground">
            {columns.map((column) => (
              <th key={column.key} className="py-2 pr-3 font-semibold">{column.label}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={index} className="border-b border-border/30 last:border-0">
              {columns.map((column) => (
                <td key={column.key} className="py-2 pr-3 capitalize">{row[column.key]}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function Analytics() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const [rangeId, setRangeId] = useState('30');
  const [custom, setCustom] = useState({ from: '', to: '' });
  const [province, setProvince] = useState('');
  const [city, setCity] = useState('');
  const [exportingCharts, setExportingCharts] = useState(false);
  const chartEls = useRef({});

  const range = useMemo(() => resolveRange(rangeId, custom), [rangeId, custom]);
  const rangeLabel = rangeLabelOf(range);
  const period = `Period: ${rangeLabel}`;

  const { data, isLoading, isError, error, refetch } = useAnalyticsData(range, isAdmin);

  const locationMatch = (name) => {
    if (!name) return false;
    if (province && name !== province) return false;
    if (city && !name.toLowerCase().includes(city.trim().toLowerCase())) return false;
    return true;
  };

  const provinceRows = (data?.users.byProvince || []).filter((row) => locationMatch(row.name));
  const resourceProvinceRows = (data?.resources.byProvince || []).filter((row) => locationMatch(row.name));

  // Every province, territory and city stays selectable, even with no sign-ups
  // yet, so the whole country can be inspected instead of only the busy places.
  const provinceCounts = Object.fromEntries(
    (data?.users.byProvince || []).map((row) => [String(row.name).toLowerCase(), row.count])
  );
  const provinceTabs = PROVINCES.map((name) => ({ name, count: provinceCounts[name.toLowerCase()] || 0 }));
  const cityRows = (data?.users.cityRows || [])
    .filter((row) => !province || String(row.province || '').toLowerCase() === province.toLowerCase())
    .filter((row) => !city || String(row.name).toLowerCase().includes(city.toLowerCase()));
  const cityTabs = (data?.users.cityRows || [])
    .filter((row) => !province || String(row.province || '').toLowerCase() === province.toLowerCase())
    .slice(0, 6);

  const kpis = data
    ? [
        { metric: 'Total registered users', value: data.users.total, change: data.users.growth, definition: 'Accounts stored on the platform.', calculation: 'Every user account in the database, counted once.', source: 'User accounts.', period, share: pct(data.users.onboarded, data.users.total), shareLabel: 'have finished onboarding and saved a settlement profile' },
        { metric: 'Monthly active users', value: data.activity.mau, definition: 'Signed-in people who opened a page in the last 30 days.', calculation: 'Distinct account IDs among stored page visits in the last 30 days.', source: 'Page visit records.', period: 'Last 30 days', share: pct(data.activity.mau, data.users.total), shareLabel: 'of all registered users opened the app in the last 30 days' },
        { metric: 'Daily active users', value: data.activity.dau, definition: 'Signed-in people who opened a page in the last 24 hours.', calculation: 'Distinct account IDs among stored page visits in the last 24 hours.', source: 'Page visit records.', period: 'Last 24 hours', share: pct(data.activity.dau, data.activity.mau), shareLabel: 'of monthly active users opened a page today' },
        { metric: 'New registrations', value: data.users.newInRange, change: data.users.growth, definition: 'Accounts created in the selected period.', calculation: 'Accounts whose creation date falls inside the period, compared with the previous equal period.', source: 'User accounts.', period, share: pct(data.users.newInRange, data.users.total), shareLabel: 'of all accounts were created inside this period' },
        { metric: 'User retention rate', value: data.users.retention === null ? 'Data unavailable' : `${data.users.retention}%`, definition: 'Active users who were also active in the previous equal period.', calculation: 'Retained active users divided by the previous period active users.', source: 'Page visit records.', period },
        { metric: 'User growth rate', value: data.users.growth === null ? 'Data unavailable' : `${data.users.growth}%`, definition: 'Change in new registrations against the previous equal period.', calculation: '(This period registrations − previous period) ÷ previous period × 100.', source: 'User accounts.', period },
        { metric: 'Total settlement tasks', value: data.settlement.total, definition: 'Checklist steps created by newcomers.', calculation: 'Every checklist record stored, across all accounts.', source: 'Checklist records.', period: 'All time', share: pct(data.settlement.usersWithPlan, data.users.total), shareLabel: 'of registered people have built a settlement checklist' },
        { metric: 'Completed settlement tasks', value: data.settlement.completed, definition: 'Checklist steps marked complete.', calculation: 'Checklist records whose completed flag is on.', source: 'Checklist records.', period: 'All time', share: data.settlement.rate, shareLabel: 'of all settlement steps are marked complete' },
        { metric: 'Checklist completion rate', value: data.settlement.rate === null ? 'Data unavailable' : `${data.settlement.rate}%`, definition: 'Completed steps divided by all steps created.', calculation: 'Completed steps ÷ all steps × 100.', source: 'Checklist records.', period: 'All time' },
        { metric: 'Total resources listed', value: data.resources.total, definition: 'Directory records in the database.', calculation: 'Every service record stored.', source: 'Service directory.', period: 'All time' },
        { metric: 'Verified resources', value: data.resources.verified, definition: 'Records whose status is verified against an official source.', calculation: 'Records with verification status "verified".', source: 'Service directory.', period: 'All time', share: data.resources.verificationRate, shareLabel: 'of the directory is verified against an official source' },
        { metric: 'Unverified or expired resources', value: data.resources.unverified, definition: 'Records pending, due for review, needing correction or inactive.', calculation: 'All records whose status is not "verified".', source: 'Service directory.', period: 'All time', share: data.resources.verificationRate === null ? null : 100 - data.resources.verificationRate, shareLabel: 'of the directory still needs review or updating' },
        { metric: 'Nexa AI conversations', value: null, unavailable: true, definition: 'Conversations are not stored in a database table yet.', calculation: 'Requires a stored conversation record per chat.', source: 'No data source yet.', period },
        { metric: 'Nexa resolution rate', value: null, unavailable: true, definition: 'Needs stored conversation outcomes before it can be measured.', calculation: 'Requires an outcome flag set by the person, not by the model.', source: 'No data source yet.', period },
        { metric: 'User satisfaction score', value: null, unavailable: true, definition: 'Feedback is sent to event analytics, not to a queryable table.', calculation: 'Requires stored feedback records.', source: 'No data source yet.', period },
        { metric: 'Job applications tracked', value: data.jobs.total, definition: 'Applications saved in the job tracker.', calculation: 'Every job application record stored.', source: 'Job tracker.', period: 'All time', share: pct(data.jobs.applied + data.jobs.interviewing + data.jobs.offers, data.jobs.total), shareLabel: 'have moved past saved into applied, interviewing or offer' },
      ]
    : [];

  // Exactly what the dashboard shows, in the compact form Nexa reads.
  const aiSummary = useMemo(() => {
    if (!data) return null;
    const provincePart = (data.users.byProvince || []).filter((row) => !province || row.name === province).slice(0, 5);
    const cityPart = (data.users.cityRows || [])
      .filter((row) => !province || String(row.province || '').toLowerCase() === province.toLowerCase())
      .filter((row) => !city || String(row.name).toLowerCase().includes(city.toLowerCase()))
      .slice(0, 5);
    return {
      reporting_period: rangeLabel,
      showing: [city, province].filter(Boolean).join(', ') || 'all of Canada',
      users: {
        total: data.users.total,
        new_in_period: data.users.newInRange,
        growth_percent_vs_previous_period: data.users.growth,
        retention_percent: data.users.retention,
        finished_onboarding: data.users.onboarded,
        top_provinces: provincePart.map((row) => `${row.name}: ${row.count}`),
        top_cities: cityPart.map((row) => `${row.name}: ${row.count}`),
      },
      activity: {
        page_visits: data.activity.visits,
        daily_active_users: data.activity.dau,
        monthly_active_users: data.activity.mau,
        returning_users: data.activity.returning,
        visit_to_signup_conversion_percent: data.activity.conversion,
      },
      settlement: {
        checklist_steps: data.settlement.total,
        completed_steps: data.settlement.completed,
        completion_rate_percent: data.settlement.rate,
        people_with_a_checklist: data.settlement.usersWithPlan,
      },
      directory: {
        records: data.resources.total,
        verified: data.resources.verified,
        verification_rate_percent: data.resources.verificationRate,
        needs_review: data.resources.needsReview,
        inactive: data.resources.inactive,
        open_correction_reports: data.resources.reportsOpen,
      },
      jobs: {
        tracked: data.jobs.total,
        applied: data.jobs.applied,
        interviewing: data.jobs.interviewing,
        offers: data.jobs.offers,
      },
      top_searches: (data.searches.top || []).slice(0, 5).map((row) => `${row.name}: ${row.count}`),
    };
  }, [data, rangeLabel, province, city]);

  const exportRows = kpis.map((row) => ({
    metric: row.metric,
    value: row.unavailable ? 'Data unavailable' : row.value,
    change: typeof row.change === 'number' ? `${row.change > 0 ? '+' : ''}${row.change}%` : '',
    share: typeof row.share === 'number' ? `${row.share}%` : '',
    period: row.period,
    definition: row.definition,
  }));

  const statusSplit = data
    ? [
        { name: 'Verified', count: data.resources.verified },
        { name: 'Needs review', count: data.resources.needsReview },
        { name: 'Inactive', count: data.resources.inactive },
        {
          name: 'Pending',
          count: Math.max(data.resources.total - data.resources.verified - data.resources.needsReview - data.resources.inactive, 0),
        },
      ].filter((row) => row.count > 0)
    : [];

  const taskSplit = data
    ? [
        { name: 'Completed', count: data.settlement.completed },
        { name: 'Pending', count: Math.max(data.settlement.total - data.settlement.completed, 0) },
      ].filter((row) => row.count > 0)
    : [];

  const handleExportCharts = async () => {
    setExportingCharts(true);
    try {
      const charts = CHART_DEFS.map((def) => ({ ...def, element: chartEls.current[def.key] })).filter((chart) => chart.element);
      await exportChartsPdf(charts, rangeLabel);
    } finally {
      setExportingCharts(false);
    }
  };

  const accentFor = (index) => colorForName(province || city, index);

  if (!isAdmin) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center">
        <Lock className="mx-auto mb-3 h-8 w-8 text-muted-foreground" />
        <h1 className="font-heading text-lg font-bold">Analytics is restricted</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          This dashboard is only available to the app owner. Signed-in visitors never see platform-wide numbers.
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 pb-24 md:pb-10">
      <div className="mb-4 flex items-start gap-3">
        <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-primary/10">
          <BarChart3 className="h-5 w-5 text-primary" />
        </div>
        <div>
          <h1 className="font-heading text-lg font-bold leading-tight">Analytics</h1>
          <p className="text-xs text-muted-foreground">
            Live platform numbers from stored records only. Nothing on this page is estimated or seeded.
          </p>
        </div>
      </div>

      <AnalyticsControls
        rangeId={rangeId}
        onRangeId={setRangeId}
        custom={custom}
        onCustom={setCustom}
        province={province}
        onProvince={(value) => { setProvince(value); setCity(''); }}
        city={city}
        onCity={setCity}
        rangeLabel={`Reporting period: ${rangeLabel}`}
        onExportCsv={() => exportCsv(exportRows, rangeId)}
        onExportPdf={() => exportPdf(exportRows, rangeLabel)}
        onExportCharts={handleExportCharts}
        exportingCharts={exportingCharts}
      />

      {(province || city) && (
        <div className="mt-3 flex flex-wrap items-center gap-2 rounded-2xl border border-primary/30 bg-primary/5 px-3 py-2">
          <span className="text-[11px] font-semibold text-primary">
            Viewing {[city, province].filter(Boolean).join(', ')}
          </span>
          <span className="text-[11px] text-muted-foreground">Charts and tables below are filtered to this place.</span>
          <button
            type="button"
            onClick={() => { setProvince(''); setCity(''); }}
            className="ml-auto inline-flex items-center gap-1 rounded-full border border-primary/30 bg-card px-2 py-0.5 text-[10px] font-semibold text-primary"
          >
            <X className="h-3 w-3" /> Show all of Canada
          </button>
        </div>
      )}

      {isLoading ? (
        <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, index) => (
            <div key={index} className="h-28 animate-pulse rounded-2xl border border-border/50 bg-card" />
          ))}
        </div>
      ) : isError ? (
        <div className="mt-6 rounded-2xl border border-border/50 bg-card py-12 text-center">
          <AlertTriangle className="mx-auto mb-3 h-7 w-7 text-destructive" />
          <p className="font-heading text-sm font-semibold">The analytics could not be loaded</p>
          <p className="mb-4 mt-1 text-xs text-muted-foreground">{error?.message || 'Please try again.'}</p>
          <Button variant="outline" className="gap-1.5 rounded-xl" onClick={() => refetch()}>
            <RotateCcw className="h-3.5 w-3.5" /> Try again
          </Button>
        </div>
      ) : (
        <div className="mt-4 space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {kpis.map((row, index) => (
              <KpiCard
                key={row.metric}
                label={row.metric}
                value={row.value}
                change={row.change}
                definition={row.definition}
                period={row.period}
                unavailable={row.unavailable}
                calculation={row.calculation}
                source={row.source}
                share={row.share}
                shareLabel={row.shareLabel}
                index={index}
                accent={accentFor(index)}
              />
            ))}
          </div>

          <AnalyticsInsights
            summary={aiSummary}
            rangeLabel={rangeLabel}
            province={province}
            city={city}
            onProvince={(value) => { setProvince(value); setCity(''); }}
            onCity={setCity}
          />

          <Section
            title="User analytics"
            description="Registrations and page activity, measured from accounts and stored visits."
            actions={
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => { setProvince(''); setCity(''); }}
                  className={`rounded-full px-2.5 py-1 text-[10px] font-semibold transition-colors ${
                    !province && !city ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground hover:text-foreground'
                  }`}
                >
                  All of Canada
                </button>
                {provinceTabs.map((tab) => {
                  const active = province.toLowerCase() === String(tab.name).toLowerCase();
                  return (
                    <button
                      key={tab.name}
                      type="button"
                      onClick={() => { setProvince(tab.name); setCity(''); }}
                      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[10px] font-semibold transition-colors ${
                        active ? 'border-primary bg-primary/10 text-primary' : 'border-border/60 text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      <span className="h-2 w-2 rounded-full" style={{ backgroundColor: colorForName(tab.name) }} />
                      {tab.name} <span className="text-foreground">{tab.count}</span>
                    </button>
                  );
                })}
              </div>
            }
          >
            <div className="mb-3 flex flex-wrap gap-1.5">
              {cityTabs.map((tab) => {
                const active = city.toLowerCase() === String(tab.name).toLowerCase();
                return (
                  <button
                    key={tab.name}
                    type="button"
                    onClick={() => { setCity(tab.name); setProvince(''); }}
                    className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[10px] font-semibold transition-colors ${
                      active ? 'border-primary bg-primary/10 text-primary' : 'border-border/60 text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    <span className="h-2 w-2 rounded-full" style={{ backgroundColor: colorForName(tab.name, 3) }} />
                    {tab.name} <span className="text-foreground">{tab.count}</span>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <div ref={(el) => { chartEls.current.registrations = el; }}>
                <p className="mb-1 text-[11px] font-semibold text-muted-foreground">New registrations per day</p>
                <TrendChart data={data.users.registrationsByDay} label="Registrations" color="#279b84" />
              </div>
              <div ref={(el) => { chartEls.current.visits = el; }}>
                <p className="mb-1 text-[11px] font-semibold text-muted-foreground">Page visits per day</p>
                <TrendChart data={data.activity.visitsByDay} label="Visits" color="#3b82f6" />
              </div>
              <div ref={(el) => { chartEls.current.usersByProvince = el; }}>
                <p className="mb-1 text-[11px] font-semibold text-muted-foreground">Users by province</p>
                <DistributionChart
                  data={provinceRows}
                  selected={province}
                  onSelect={(name) => { setProvince(name); setCity(''); }}
                />
              </div>
              <div ref={(el) => { chartEls.current.usersByCity = el; }}>
                <p className="mb-1 text-[11px] font-semibold text-muted-foreground">Users by city</p>
                <DistributionChart
                  data={cityRows}
                  limit={6}
                  selected={city}
                  onSelect={(name) => { setCity(name); setProvince(''); }}
                />
              </div>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
              <div>
                <p className="mb-1 text-[11px] font-semibold text-muted-foreground">Immigration status (voluntary)</p>
                <DistributionChart data={data.users.byStatus} type="donut" limit={5} />
              </div>
              <div>
                <p className="mb-1 text-[11px] font-semibold text-muted-foreground">Language preference (voluntary)</p>
                <DistributionChart data={data.users.byLanguage} type="donut" limit={5} />
              </div>
            </div>
          </Section>

          <Section title="Settlement progress" description="How far newcomers get through their own settlement checklists.">
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <div ref={(el) => { chartEls.current.categories = el; }}>
                <p className="mb-1 text-[11px] font-semibold text-muted-foreground">Steps by category</p>
                <DistributionChart data={data.settlement.byCategory} />
              </div>
              <div ref={(el) => { chartEls.current.tasks = el; }}>
                <p className="mb-1 text-[11px] font-semibold text-muted-foreground">Completed versus pending</p>
                <DistributionChart data={taskSplit} type="donut" />
              </div>
            </div>
            <p className="mt-3 text-[11px] text-muted-foreground">
              Overdue tasks are not shown: checklist steps have no due date stored, so an overdue count would be invented.
              {' '}{data.settlement.usersWithPlan} people have created at least one step.
            </p>
          </Section>

          <Section title="Nexa AI performance" description="What can and cannot be measured today.">
            <div className="rounded-xl bg-muted/50 p-3 text-[11px] leading-relaxed text-muted-foreground">
              Conversation volume, response time, resolution rate and satisfaction are not stored in a database table, so
              they are reported as unavailable rather than guessed. Answer feedback is currently sent to event analytics.
              To measure Nexa properly, each conversation needs its own stored record with topic, citation coverage and
              whether the person got what they needed. Private conversation text is never shown here.
            </div>
          </Section>

          <Section title="Resource and directory analytics" description="Quality of the national directory and what people report.">
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <div ref={(el) => { chartEls.current.status = el; }}>
                <p className="mb-1 text-[11px] font-semibold text-muted-foreground">Verification status</p>
                <DistributionChart data={statusSplit} type="donut" />
              </div>
              <div ref={(el) => { chartEls.current.resourcesByProvince = el; }}>
                <p className="mb-1 text-[11px] font-semibold text-muted-foreground">Resources by province</p>
                <DistributionChart
                  data={resourceProvinceRows}
                  selected={province}
                  onSelect={(name) => { setProvince(name); setCity(''); }}
                />
              </div>
            </div>
            <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
              <div>
                <p className="mb-2 text-[11px] font-semibold text-muted-foreground">Open reports</p>
                <Table
                  columns={[{ key: 'name', label: 'Listing' }, { key: 'issue', label: 'Issue' }, { key: 'status', label: 'Status' }]}
                  rows={data.resources.recentReports}
                  empty="No open reports. Every listing is currently unreported."
                />
              </div>
              <div>
                <p className="mb-2 text-[11px] font-semibold text-muted-foreground">Most searched terms</p>
                <Table
                  columns={[{ key: 'name', label: 'Term' }, { key: 'count', label: 'Searches' }]}
                  rows={data.searches.top}
                  empty="No directory searches recorded yet."
                />
              </div>
            </div>
            <p className="mt-3 text-[11px] text-muted-foreground">
              Verification rate: {data.resources.verificationRate === null ? 'no records yet' : `${data.resources.verificationRate}%`}.
              {' '}Average time since last verification: {data.resources.avgDaysSinceVerified === null ? 'not recorded' : `${data.resources.avgDaysSinceVerified} days`}.
              {' '}{data.resources.reportsOpen} open, {data.resources.reportsReviewing} in review, {data.resources.reportsResolved} closed.
            </p>
          </Section>

          <ListingReportsSection />

          <Section title="Employment and career" description="Activity in the job tracker. Placement is never claimed without a user-confirmed outcome.">
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <div ref={(el) => { chartEls.current.jobs = el; }}>
                <p className="mb-1 text-[11px] font-semibold text-muted-foreground">Applications by status</p>
                <DistributionChart data={data.jobs.byStatus} />
              </div>
              <div className="grid grid-cols-2 gap-3 self-start">
                {[
                  { label: 'Saved', value: data.jobs.saved },
                  { label: 'Applied', value: data.jobs.applied },
                  { label: 'Interviewing', value: data.jobs.interviewing },
                  { label: 'Offers recorded', value: data.jobs.offers },
                ].map((item) => (
                  <div key={item.label} className="rounded-xl border border-border/50 p-3">
                    <p className="text-[10px] uppercase tracking-wide text-muted-foreground">{item.label}</p>
                    <p className="font-heading text-lg font-bold">{item.value}</p>
                  </div>
                ))}
                <p className="col-span-2 text-[11px] text-muted-foreground">
                  Resume builder, interview prep and job coach sessions are not stored as records, so they are not counted here.
                </p>
              </div>
            </div>
          </Section>

          <Section title="Platform growth" description="Traffic and conversion from the data the app stores.">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {[
                { label: 'Page visits in period', value: data.activity.visits },
                { label: 'Previous equal period', value: data.activity.prevVisits },
                { label: 'Visitor to registration', value: data.activity.conversion === null ? 'Data unavailable' : `${data.activity.conversion}%` },
                { label: 'Returning signed-in users', value: data.activity.returning },
              ].map((item) => (
                <div key={item.label} className="rounded-xl border border-border/50 p-3">
                  <p className="text-[10px] uppercase tracking-wide text-muted-foreground">{item.label}</p>
                  <p className="font-heading text-lg font-bold">{item.value}</p>
                </div>
              ))}
            </div>
            <p className="mt-3 text-[11px] text-muted-foreground">
              Revenue, subscriptions, referral traffic and acquisition cost are shown nowhere because no payment or
              referral data is connected to this app. Onboarded profiles: {data.users.onboarded}.
            </p>
          </Section>

          <div className="rounded-2xl border border-border/50 bg-card p-4">
            <h2 className="mb-2 font-heading text-sm font-bold">How each metric is calculated</h2>
            <ul className="space-y-1.5 text-[11px] leading-relaxed text-muted-foreground">
              <li><strong>Active user:</strong> a signed-in account that created at least one page visit in the window. Guests are not counted.</li>
              <li><strong>Retention rate:</strong> active users who were also active in the previous equal-length period, divided by the previous period's active users.</li>
              <li><strong>Growth rate:</strong> new registrations this period minus the previous period, divided by the previous period.</li>
              <li><strong>Conversion rate:</strong> new registrations divided by page visits in the period.</li>
              <li><strong>Task completion rate:</strong> checklist steps marked complete divided by all steps stored.</li>
              <li><strong>Resource verification rate:</strong> records with status verified divided by all directory records.</li>
              <li><strong>Colour key:</strong> every province keeps one fixed colour across all charts; cities use their own colours from the same palette.</li>
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}