import { money } from '../lib/format';

export default function GeoBars({ data }) {
  const max = Math.max(...data.map((row) => row.revenue), 1);
  return (
    <ul className="space-y-3">
      {data.map((row) => (
        <li key={row.governorate}>
          <div className="mb-1 flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-300">{row.governorate}</span>
            <span className="text-slate-400">{row.orders} طلب · {money(row.revenue)} ج.م</span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-night">
            <div className="h-full rounded-full bg-gradient-to-l from-sky to-mint" style={{ width: `${(row.revenue / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}
