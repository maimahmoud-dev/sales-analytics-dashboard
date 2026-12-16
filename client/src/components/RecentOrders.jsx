import { dayLabel, money, STATUS_LABELS } from '../lib/format';

const STATUS_STYLES = {
  delivered: 'bg-mint/10 text-mint',
  shipped: 'bg-sky/10 text-sky',
  preparing: 'bg-violet/10 text-violet',
  confirmed: 'bg-sky/10 text-sky',
  pending: 'bg-amber/10 text-amber',
  cancelled: 'bg-rose/10 text-rose'
};

export default function RecentOrders({ data }) {
  return (
    <div className="-mx-1 overflow-x-auto px-1">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-[11px] uppercase tracking-wide text-slate-500">
            <th className="pb-2 text-right font-semibold">التاريخ</th>
            <th className="pb-2 text-right font-semibold">العميل</th>
            <th className="hidden pb-2 text-right font-semibold sm:table-cell">القناة</th>
            <th className="hidden pb-2 text-right font-semibold md:table-cell">المحافظة</th>
            <th className="pb-2 text-right font-semibold">القيمة</th>
            <th className="pb-2 text-right font-semibold">الحالة</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {data.map((row) => (
            <tr key={row.id}>
              <td className="py-2.5 text-slate-400">{dayLabel(row.date)}</td>
              <td className="py-2.5 text-slate-200">{row.customer}</td>
              <td className="hidden py-2.5 text-slate-400 sm:table-cell">{row.channel}</td>
              <td className="hidden py-2.5 text-slate-400 md:table-cell">{row.governorate}</td>
              <td className="py-2.5 font-semibold text-slate-200">{money(row.total)}</td>
              <td className="py-2.5">
                <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${STATUS_STYLES[row.status] || 'bg-slate-700 text-slate-300'}`}>
                  {STATUS_LABELS[row.status] || row.status}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
