import {
  Area, CartesianGrid, ComposedChart, Legend, Line, ResponsiveContainer, Tooltip, XAxis, YAxis
} from 'recharts';
import { bucketLabel, money } from '../lib/format';

function CustomTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-line bg-night/95 px-3 py-2 text-xs shadow-xl">
      <p className="mb-1 font-bold text-slate-200">{label}</p>
      {payload.map((entry) => (
        <p key={entry.dataKey} className="flex items-center gap-2 text-slate-300">
          <span className="h-2 w-2 rounded-full" style={{ background: entry.color }} />
          {entry.dataKey === 'revenue' ? 'الإيرادات' : 'الطلبات'}: <span className="font-bold">{money(entry.value)}</span>
        </p>
      ))}
    </div>
  );
}

export default function RevenueChart({ series, bucket }) {
  const data = series.map((row) => ({ ...row, label: bucketLabel(row.bucket, bucket) }));
  return (
    <div className="h-60 w-full min-w-0 sm:h-72">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data} margin={{ top: 8, right: 6, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#34d399" stopOpacity={0.35} />
              <stop offset="100%" stopColor="#34d399" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke="#232b36" strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="label" tick={{ fill: '#7c8899', fontSize: 11 }} tickLine={false} axisLine={{ stroke: '#232b36' }} minTickGap={18} />
          <YAxis yAxisId="left" width={38} tick={{ fill: '#7c8899', fontSize: 10 }} tickLine={false} axisLine={false} tickFormatter={(value) => money(value, true)} />
          <YAxis yAxisId="right" orientation="right" width={30} tick={{ fill: '#7c8899', fontSize: 10 }} tickLine={false} axisLine={false} />
          <Tooltip content={<CustomTooltip />} />
          <Legend wrapperStyle={{ fontSize: 11, color: '#7c8899' }} formatter={(value) => (value === 'revenue' ? 'الإيرادات' : 'عدد الطلبات')} />
          <Area yAxisId="left" type="monotone" dataKey="revenue" stroke="#34d399" strokeWidth={2} fill="url(#revGrad)" isAnimationActive={false} />
          <Line yAxisId="right" type="monotone" dataKey="orders" stroke="#38bdf8" strokeWidth={2} dot={false} isAnimationActive={false} />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}
