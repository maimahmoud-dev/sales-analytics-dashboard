import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { money } from '../lib/format';

const COLORS = ['#34d399', '#38bdf8', '#a78bfa', '#fbbf24', '#fb7185', '#94a3b8'];

export default function ChannelDonut({ data }) {
  const total = data.reduce((sum, row) => sum + row.revenue, 0);
  return (
    <div className="flex min-w-0 flex-col gap-4 sm:flex-row sm:items-center">
      <div className="relative h-44 w-44 shrink-0 self-center">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={data} dataKey="revenue" nameKey="channel" innerRadius={54} outerRadius={78} paddingAngle={2} stroke="none" isAnimationActive={false}>
              {data.map((row, index) => <Cell key={row.channel} fill={COLORS[index % COLORS.length]} />)}
            </Pie>
            <Tooltip
              formatter={(value, name) => [`${money(value)} ج.م`, name]}
              contentStyle={{ background: '#0d1117', border: '1px solid #232b36', borderRadius: 12, fontSize: 12 }}
              itemStyle={{ color: '#cbd5e1' }}
            />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 grid place-content-center text-center">
          <p className="text-[10px] text-slate-400">إجمالي</p>
          <p className="font-display text-sm font-bold text-slate-100">{money(total, true)}</p>
        </div>
      </div>
      <ul className="min-w-0 flex-1 space-y-2">
        {data.map((row, index) => (
          <li key={row.channel} className="flex items-center justify-between gap-2 text-xs">
            <span className="flex items-center gap-2 text-slate-300">
              <span className="h-2 w-2 rounded-full" style={{ background: COLORS[index % COLORS.length] }} />
              {row.channel}
            </span>
            <span className="text-slate-400">
              {((row.revenue / total) * 100).toFixed(1)}% · {row.conversion}% تحويل
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
