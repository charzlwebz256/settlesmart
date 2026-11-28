import {
  Bar,
  BarChart,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { colorForName } from '@/lib/chartColors';

const pretty = (value) => String(value || '').replace(/_/g, ' ');

// A coloured bar or donut where every place keeps its own colour, with a
// clickable key underneath: tapping a name filters the dashboard to it.
export default function DistributionChart({ data, type = 'bar', limit = 8, onSelect, selected }) {
  const rows = (data || []).slice(0, limit).map((row) => ({
    ...row,
    key: row.name,
    name: pretty(row.name),
  }));

  if (rows.length === 0) {
    return (
      <div className="flex h-56 items-center justify-center rounded-xl border border-dashed border-border/60 text-xs text-muted-foreground">
        Nothing recorded for this breakdown yet.
      </div>
    );
  }

  const colorOf = (row, index) => colorForName(row.key, index);
  // Percentages make the split readable at a glance, without doing the maths in your head.
  const total = rows.reduce((sum, row) => sum + (Number(row.count) || 0), 0);
  const share = (value) => (total ? Math.round((Number(value) / total) * 100) : 0);

  const key = (
    <div className="mt-2 flex flex-wrap gap-1.5">
      {rows.map((row, index) => {
        const active = selected && selected.toLowerCase() === String(row.key).toLowerCase();
        return (
          <button
            key={row.key}
            type="button"
            onClick={() => onSelect?.(row.key)}
            className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-medium transition-colors ${
              active
                ? 'border-primary bg-primary/10 text-primary'
                : 'border-border/60 text-muted-foreground hover:border-primary/40 hover:text-foreground'
            }`}
            title={`Show only ${row.name}`}
          >
            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: colorOf(row, index) }} />
            {row.name}
            <span className="font-semibold text-foreground">{row.count}</span>
            <span className="text-muted-foreground/80">{share(row.count)}%</span>
          </button>
        );
      })}
    </div>
  );

  if (type === 'donut') {
    return (
      <div>
        <div className="h-52 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie data={rows} dataKey="count" nameKey="name" innerRadius="42%" outerRadius="76%" paddingAngle={3}>
                {rows.map((row, index) => (
                  <Cell
                    key={row.key}
                    fill={colorOf(row, index)}
                    stroke="#ffffff"
                    strokeWidth={2}
                    onClick={() => onSelect?.(row.key)}
                    className={onSelect ? 'cursor-pointer' : undefined}
                  />
                ))}
              </Pie>
              <Tooltip
                contentStyle={{ borderRadius: 12, fontSize: 12, border: '1px solid hsl(210 15% 90%)' }}
                formatter={(value, name) => [`${value} (${share(value)}%)`, name]}
              />
            </PieChart>
          </ResponsiveContainer>
        </div>
        {key}
      </div>
    );
  }

  return (
    <div>
      <div className="h-52 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={rows} layout="vertical" margin={{ top: 4, right: 20, bottom: 0, left: 8 }}>
            <XAxis type="number" hide allowDecimals={false} />
            <YAxis type="category" dataKey="name" width={108} tick={{ fontSize: 10 }} tickLine={false} axisLine={false} />
            <Tooltip
              contentStyle={{ borderRadius: 12, fontSize: 12, border: '1px solid hsl(210 15% 90%)' }}
              formatter={(value, name, entry) => [`${value} (${share(value)}%)`, entry?.payload?.name || name]}
            />
            <Bar dataKey="count" radius={[0, 6, 6, 0]} onClick={(entry) => onSelect?.(entry?.key)} className={onSelect ? 'cursor-pointer' : undefined}>
              {rows.map((row, index) => (
                <Cell key={row.key} fill={colorOf(row, index)} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      {key}
    </div>
  );
}