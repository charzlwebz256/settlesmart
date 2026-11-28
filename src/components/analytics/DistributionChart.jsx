import {
  Bar,
  BarChart,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

const COLORS = ['#279b84', '#f59e0b', '#3b82f6', '#8b5cf6', '#ef4444', '#14b8a6', '#e11d48', '#84cc16'];

const pretty = (value) => String(value || '').replace(/_/g, ' ');

export default function DistributionChart({ data, type = 'bar', limit = 8 }) {
  const rows = (data || []).slice(0, limit).map((row) => ({ ...row, name: pretty(row.name) }));

  if (rows.length === 0) {
    return (
      <div className="flex h-56 items-center justify-center rounded-xl border border-dashed border-border/60 text-xs text-muted-foreground">
        Nothing recorded for this breakdown yet.
      </div>
    );
  }

  if (type === 'donut') {
    return (
      <div className="h-56 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={rows} dataKey="count" nameKey="name" innerRadius="45%" outerRadius="78%" paddingAngle={2}>
              {rows.map((row, index) => (
                <Cell key={row.name} fill={COLORS[index % COLORS.length]} />
              ))}
            </Pie>
            <Tooltip contentStyle={{ borderRadius: 12, fontSize: 12 }} />
            <Legend wrapperStyle={{ fontSize: 10 }} />
          </PieChart>
        </ResponsiveContainer>
      </div>
    );
  }

  return (
    <div className="h-56 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} layout="vertical" margin={{ top: 4, right: 16, bottom: 0, left: 8 }}>
          <XAxis type="number" hide allowDecimals={false} />
          <YAxis type="category" dataKey="name" width={104} tick={{ fontSize: 10 }} tickLine={false} axisLine={false} />
          <Tooltip contentStyle={{ borderRadius: 12, fontSize: 12 }} />
          <Bar dataKey="count" radius={[0, 6, 6, 0]} fill="#279b84" />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}