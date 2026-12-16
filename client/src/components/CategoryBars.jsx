import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { money } from '../lib/format';

const COLORS = ['#34d399', '#38bdf8', '#a78bfa', '#fbbf24', '#fb7185'];

export default function CategoryBars({ data }) {
  return (
    <div className="h-52 w-full min-w-0 sm:h-60">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 6, left: 0, bottom: 0 }}>
          <CartesianGrid stroke="#232b36" strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="category" tick={{ fill: '#7c8899', fontSize: 11 }} tickLine={false} axisLine={{ stroke: '#232b36' }} />
          <YAxis width={38} tick={{ fill: '#7c8899', fontSize: 10 }} tickLine={false} axisLine={false} tickFormatter={(value) => money(value, true)} />
          <Tooltip
            cursor={{ fill: 'rgba(148,163,184,0.06)' }}
            formatter={(value) => [`${money(value)} ج.م`, 'الإيرادات']}
            contentStyle={{ background: '#0d1117', border: '1px solid #232b36', borderRadius: 12, fontSize: 12 }}
            itemStyle={{ color: '#cbd5e1' }}
          />
          <Bar dataKey="revenue" radius={[8, 8, 0, 0]} isAnimationActive={false}>
            {data.map((row, index) => <Cell key={row.category} fill={COLORS[index % COLORS.length]} />)}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
