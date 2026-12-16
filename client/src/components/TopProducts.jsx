import { money } from '../lib/format';

export default function TopProducts({ data }) {
  const max = Math.max(...data.map((row) => row.revenue), 1);
  return (
    <div className="-mx-1 overflow-x-auto px-1">
      <table className="w-full min-w-[460px] text-sm">
        <thead>
          <tr className="text-[11px] uppercase tracking-wide text-slate-500">
            <th className="pb-2 text-right font-semibold">المنتج</th>
            <th className="pb-2 text-right font-semibold">القطع</th>
            <th className="pb-2 text-right font-semibold">الإيرادات</th>
            <th className="pb-2 text-right font-semibold">الربح</th>
            <th className="pb-2 text-right font-semibold">المساهمة</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {data.map((row) => (
            <tr key={row.name}>
              <td className="py-2.5">
                <p className="font-semibold text-slate-200">{row.name}</p>
                <p className="text-[11px] text-slate-500">{row.category}</p>
              </td>
              <td className="py-2.5 text-slate-400">{row.units}</td>
              <td className="py-2.5 font-semibold text-slate-200">{money(row.revenue)}</td>
              <td className="py-2.5 text-mint">{money(row.profit)}</td>
              <td className="py-2.5">
                <div className="h-1.5 w-24 overflow-hidden rounded-full bg-night">
                  <div className="h-full rounded-full bg-mint/80" style={{ width: `${(row.revenue / max) * 100}%` }} />
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
