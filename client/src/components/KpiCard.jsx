import { Area, AreaChart, ResponsiveContainer } from 'recharts';

export default function KpiCard({ label, value, delta, suffix, series, color = '#34d399', invert = false }) {
  const positive = invert ? delta <= 0 : delta >= 0;
  const data = (series || []).map((point, index) => ({ index, value: point }));
  return (
    <div className="panel flex min-w-0 flex-col justify-between gap-3">
      <div className="flex items-start justify-between gap-2">
        <p className="muted font-semibold">{label}</p>
        {delta !== undefined && (
          <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${positive ? 'bg-mint/10 text-mint' : 'bg-rose/10 text-rose'}`}>
            {delta > 0 ? '▲' : delta < 0 ? '▼' : '•'} {Math.abs(delta)}{suffix || '%'}
          </span>
        )}
      </div>
      <div>
        <p className="truncate font-display text-xl font-bold text-slate-50 sm:text-2xl">{value}</p>
      </div>
      {data.length > 1 && (
        <div className="h-10 -mb-1">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data}>
              <Area type="monotone" dataKey="value" stroke={color} fill={color} fillOpacity={0.12} strokeWidth={1.6} isAnimationActive={false} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
