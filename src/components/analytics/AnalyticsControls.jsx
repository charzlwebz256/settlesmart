import { BarChart3, Download, FileText, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { MobileSelect as Select, MobileSelectContent as SelectContent, MobileSelectItem as SelectItem, MobileSelectTrigger as SelectTrigger, MobileSelectValue as SelectValue } from '@/components/ui/mobile-select';
import { PROVINCES, PROVINCE_CITIES, citiesFor } from '@/data/canadaLocations';

const ALL_CITIES = [...new Set(Object.values(PROVINCE_CITIES).flat())].sort((a, b) => a.localeCompare(b));

const RANGES = [
  { id: '7', label: 'Last 7 days', days: 7 },
  { id: '30', label: 'Last 30 days', days: 30 },
  { id: '90', label: 'Last 90 days', days: 90 },
  { id: '365', label: 'Last 12 months', days: 365 },
  { id: 'custom', label: 'Custom range', days: null },
];

export default function AnalyticsControls({
  rangeId,
  onRangeId,
  custom,
  onCustom,
  province,
  onProvince,
  city,
  onCity,
  onExportCsv,
  onExportPdf,
  onExportCharts,
  exportingCharts,
  rangeLabel,
}) {
  // Every province, territory and city in Canada is selectable, whether or not
  // anyone from there has signed up yet.
  const cityOptions = province ? citiesFor(province) : ALL_CITIES;

  return (
    <div className="rounded-2xl border border-border/50 bg-card p-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex flex-wrap gap-1.5">
          {RANGES.map((option) => (
            <button
              key={option.id}
              type="button"
              onClick={() => onRangeId(option.id)}
              className={`rounded-full px-3 py-1.5 text-[11px] font-semibold transition-colors ${
                rangeId === option.id
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-muted text-muted-foreground hover:text-foreground'
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>

        <div className="ml-auto flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" className="rounded-xl gap-1.5" onClick={onExportCsv}>
            <Download className="h-3.5 w-3.5" /> CSV
          </Button>
          <Button variant="outline" size="sm" className="rounded-xl gap-1.5" onClick={onExportPdf}>
            <FileText className="h-3.5 w-3.5" /> PDF
          </Button>
          <Button size="sm" className="rounded-xl gap-1.5" onClick={onExportCharts} disabled={exportingCharts}>
            <BarChart3 className="h-3.5 w-3.5" /> {exportingCharts ? 'Preparing…' : 'Download charts'}
          </Button>
        </div>
      </div>

      {rangeId === 'custom' && (
        <div className="mt-2.5 flex flex-wrap items-center gap-2">
          <Input
            type="date"
            value={custom.from}
            max={custom.to}
            onChange={(event) => onCustom({ ...custom, from: event.target.value })}
            className="h-9 w-auto rounded-xl text-xs"
          />
          <span className="text-xs text-muted-foreground">to</span>
          <Input
            type="date"
            value={custom.to}
            min={custom.from}
            onChange={(event) => onCustom({ ...custom, to: event.target.value })}
            className="h-9 w-auto rounded-xl text-xs"
          />
        </div>
      )}

      <div className="mt-2.5 flex flex-wrap items-center gap-2 border-t border-border/40 pt-2.5">
        <Select value={province || 'all'} onValueChange={(value) => onProvince(value === 'all' ? '' : value)}>
          <SelectTrigger className="h-9 w-full rounded-xl text-xs sm:w-52">
            <SelectValue placeholder="All provinces" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All provinces and territories</SelectItem>
            {PROVINCES.map((name) => (
              <SelectItem key={name} value={name}>{name}</SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={city || 'all'} onValueChange={(value) => onCity(value === 'all' ? '' : value)}>
          <SelectTrigger className="h-9 w-full rounded-xl text-xs sm:w-48">
            <SelectValue placeholder="All cities" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All cities</SelectItem>
            {cityOptions.map((name) => (
              <SelectItem key={name} value={name}>{name}</SelectItem>
            ))}
          </SelectContent>
        </Select>

        {(province || city) && (
          <Button
            variant="ghost"
            size="sm"
            className="rounded-xl gap-1.5 text-xs"
            onClick={() => { onProvince(''); onCity(''); }}
          >
            <RotateCcw className="h-3.5 w-3.5" /> Clear
          </Button>
        )}

        <span className="ml-auto text-[11px] text-muted-foreground">{rangeLabel}</span>
      </div>
    </div>
  );
}