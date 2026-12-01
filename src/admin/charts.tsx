// Charts for the dashboard and Reports, drawn with Recharts (bundled, works offline).
// Colours come from the CSS role variables, so both themes stay on the tokens.
// Charts are drawn once with no animation (admin is a still task area).
import { useEffect, useState } from 'react';
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useAdmin } from './db';
import { rm } from './ui';

function useChartColours() {
  const { theme } = useAdmin();
  const read = () => {
    const s = getComputedStyle(document.documentElement);
    const v = (n: string) => s.getPropertyValue(n).trim();
    return { series: v('--adm-chart'), soft: v('--adm-chart-soft'), grid: v('--rv-line'), text: v('--rv-muted'), card: v('--rv-card'), ink: v('--rv-ink') };
  };
  const [c, setC] = useState(read);
  useEffect(() => setC(read()), [theme]);
  return c;
}

const short = (n: number) => (n >= 1000 ? `RM ${(n / 1000).toFixed(n >= 10000 ? 0 : 1)}k` : `RM ${Math.round(n)}`);

function TipBox({ active, payload, label, money = true }: { active?: boolean; payload?: { value: number }[]; label?: string; money?: boolean }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="adm-tip">
      <div className="small text-muted-2">{label}</div>
      <div className="fw-semibold tabular">{money ? rm(payload[0].value) : payload[0].value.toLocaleString('en-MY')}</div>
    </div>
  );
}

/**
 * Revenue per day: one series, so no legend. Sample sales are a few orders a day with
 * quiet days between, so each day is its own bar (a line would draw spikes between them).
 * Ranges over 45 days are summed per week to stay readable.
 */
export function TrendChart({ data, height = 260, label }: { data: { day: string; value: number }[]; height?: number; label: string }) {
  const c = useChartColours();
  const weekly = data.length > 45;
  const rows = weekly
    ? Array.from({ length: Math.ceil(data.length / 7) }, (_, i) => {
        const wk = data.slice(i * 7, i * 7 + 7);
        return { day: `w/c ${wk[0].day}`, value: Math.round(wk.reduce((n, d) => n + d.value, 0) * 100) / 100 };
      })
    : data;
  if (data.length <= 1)
    return (
      <div role="img" aria-label={label} className="py-4">
        <p className="adm-kpi-value tabular mb-1">{rm(data[0]?.value ?? 0)}</p>
        <p className="small text-muted-2 mb-0">Revenue today</p>
      </div>
    );
  return (
    <div role="img" aria-label={label} style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} margin={{ top: 8, right: 8, bottom: 0, left: 0 }} barCategoryGap={weekly ? '25%' : '18%'}>
          <CartesianGrid stroke={c.grid} vertical={false} />
          <XAxis dataKey="day" tick={{ fill: c.text, fontSize: 12 }} tickLine={false} axisLine={{ stroke: c.grid }} interval="preserveStartEnd" minTickGap={24} />
          <YAxis tickFormatter={short} tick={{ fill: c.text, fontSize: 12 }} tickLine={false} axisLine={false} width={62} />
          <Tooltip content={<TipBox />} cursor={{ fill: c.grid, opacity: 0.5 }} />
          <Bar dataKey="value" fill={c.series} radius={[4, 4, 0, 0]} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
      {weekly && <p className="small text-muted-2 mt-1 mb-0">Weekly totals (w/c = week starting).</p>}
    </div>
  );
}

/** One measure across items: horizontal bars, largest first, values printed on the bars' ends. */
export function BarList({ data, label, money = true, height }: { data: { name: string; value: number }[]; label: string; money?: boolean; height?: number }) {
  const c = useChartColours();
  const h = height ?? Math.max(160, data.length * 40);
  return (
    <div role="img" aria-label={label} style={{ height: h }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 0, right: 76, bottom: 0, left: 0 }} barCategoryGap={10}>
          <XAxis type="number" hide />
          <YAxis type="category" dataKey="name" width={150} tick={{ fill: c.ink, fontSize: 13 }} tickLine={false} axisLine={false} />
          <Tooltip content={<TipBox money={money} />} cursor={{ fill: c.grid, opacity: 0.5 }} />
          <Bar
            dataKey="value"
            radius={[0, 6, 6, 0]}
            isAnimationActive={false}
            label={{ position: 'right', fill: c.ink, fontSize: 12, formatter: (v: unknown) => (money ? short(Number(v)) : Number(v).toLocaleString('en-MY')) }}
          >
            {data.map((d) => <Cell key={d.name} fill={c.series} />)}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
