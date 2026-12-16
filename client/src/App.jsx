import { useEffect, useState } from 'react';
import { fetchMe, logout, fetchOverview } from './lib/api';
import Login from './pages/Login';
import Users from './pages/Users';
import { egp, money, pct } from './lib/format';
import KpiCard from './components/KpiCard';
import RevenueChart from './components/RevenueChart';
import ChannelDonut from './components/ChannelDonut';
import CategoryBars from './components/CategoryBars';
import GeoBars from './components/GeoBars';
import TopProducts from './components/TopProducts';
import RecentOrders from './components/RecentOrders';

const RANGES = [
  { key: '7d', label: '7 أيام' },
  { key: '30d', label: '30 يوم' },
  { key: '90d', label: '90 يوم' },
  { key: '12m', label: '12 شهر' }
];

export default function App() {
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [range, setRange] = useState('30d');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [updatedAt, setUpdatedAt] = useState(null);
  const [view, setView] = useState('dashboard');

  useEffect(() => {
    let alive = true;
    fetchMe()
      .then((payload) => alive && setUser(payload.user))
      .catch(() => alive && setUser(null))
      .finally(() => alive && setAuthLoading(false));
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    if (!user) return undefined;
    let alive = true;
    setLoading(true);
    setError('');
    fetchOverview(range)
      .then((payload) => {
        if (!alive) return;
        setData(payload);
        setUpdatedAt(new Date());
      })
      .catch((err) => {
        if (!alive) return;
        if (err.status === 401) setUser(null);
        else setError(err.message);
      })
      .finally(() => alive && setLoading(false));
    return () => { alive = false; };
  }, [range, user]);

  const signOut = async () => {
    try {
      await logout();
    } finally {
      setUser(null);
      setData(null);
    }
  };

  if (authLoading) {
    return (
      <div className="grid min-h-screen place-items-center text-sm text-slate-400">جاري التحقق من الجلسة...</div>
    );
  }

  if (!user) {
    return <Login onSuccess={(nextUser) => { setUser(nextUser); setView('dashboard'); setRange('30d'); }} />;
  }

  if (view === 'users' && user.role === 'admin') {
    return <Users me={user} onBack={() => setView('dashboard')} />;
  }

  const revenueSeries = data?.series.map((row) => row.revenue) || [];
  const orderSeries = data?.series.map((row) => row.orders) || [];

  return (
    <div className="min-h-screen">
      <header className="border-b border-line bg-slate2/60 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-mint/15 text-mint">
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M4 19V5m0 14h16M8 15l4-5 3 3 4-6" />
              </svg>
            </span>
            <div>
              <h1 className="font-display text-base font-bold text-slate-50">تحليلات المبيعات</h1>
              <p className="text-[11px] text-slate-400">لوحة تحليلات متجر مي ستور · البيانات متزامنة من قاعدة بيانات المتجر</p>
            </div>
          </div>
          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
            <div className="flex w-full max-w-full items-center gap-1 overflow-x-auto rounded-xl border border-line bg-night p-1 sm:w-auto">
              {RANGES.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setRange(item.key)}
                  className={`tab whitespace-nowrap ${range === item.key ? 'tab-active' : ''}`}
                >
                  {item.label}
                </button>
              ))}
            </div>
            {user.role === 'admin' && (
              <a
                href="https://mai-store-1.onrender.com/admin"
                target="_blank"
                rel="noopener noreferrer"
                className="pill hover:border-mint/40 hover:text-mint"
                title="لوحة تحكم المتجر"
              >
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M3 9.5 4.6 4h14.8L21 9.5M3 9.5h18M3 9.5v10A1.5 1.5 0 0 0 4.5 21h15A1.5 1.5 0 0 0 21 19.5v-10M9 21v-6h6v6" />
                </svg>
                <span className="text-[11px] sm:text-xs">لوحة المتجر</span>
              </a>
            )}
            {user.role === 'admin' && (
              <button
                type="button"
                onClick={() => setView('users')}
                className="pill hover:border-mint/40 hover:text-mint"
                title="إدارة المستخدمين"
                aria-label="إدارة المستخدمين"
              >
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M16 19v-1.5a3.5 3.5 0 0 0-3.5-3.5h-5A3.5 3.5 0 0 0 4 17.5V19M10 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7M20 19v-1.5a3.5 3.5 0 0 0-2.5-3.35M15.5 4.2a3.5 3.5 0 0 1 0 6.6" />
                </svg>
                <span className="text-[11px] sm:text-xs">المستخدمين</span>
              </button>
            )}
            <button
              type="button"
              onClick={signOut}
              className="pill hover:border-rose/40 hover:text-rose"
              title={user?.email || ''}
              aria-label="خروج"
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M15 17l5-5-5-5M20 12H9M12 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h6" />
              </svg>
              <span className="text-[11px] sm:text-xs">خروج</span>
            </button>
            <span className="pill hidden md:inline-flex">
              <span className="h-1.5 w-1.5 rounded-full bg-mint" />
              {data?.source?.last_sync_at
                ? `مزامنة من مي ستور ${new Date(data.source.last_sync_at).toLocaleTimeString('ar-EG-u-nu-latn', { hour: '2-digit', minute: '2-digit' })}`
                : 'جاري التحميل'}
            </span>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl space-y-4 px-3 py-5 sm:px-6 sm:py-6">
        {error && <div className="rounded-xl border border-rose/30 bg-rose/10 px-4 py-3 text-sm text-rose">{error}</div>}

        {!data && loading && (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: 6 }).map((_, index) => (
              <div key={index} className="panel h-28 animate-pulse bg-slate2/60" />
            ))}
          </div>
        )}

        {data && (
          <>
            <div className={`grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-3 ${loading ? 'opacity-60 transition' : ''}`}>
              <KpiCard label="الإيرادات" value={egp(data.kpis.revenue.value)} delta={data.kpis.revenue.delta} series={revenueSeries} color="#34d399" />
              <KpiCard label="عدد الطلبات" value={money(data.kpis.orders.value)} delta={data.kpis.orders.delta} series={orderSeries} color="#38bdf8" />
              <KpiCard label="متوسط قيمة الطلب" value={egp(data.kpis.aov.value)} delta={data.kpis.aov.delta} color="#a78bfa" />
              <KpiCard label="نسبة الإلغاء" value={`${data.kpis.cancelRate.value}%`} delta={data.kpis.cancelRate.delta} suffix=" نقطة" color="#fbbf24" invert />
              <KpiCard label="هامش الربح" value={`${data.kpis.margin.value}%`} delta={data.kpis.margin.delta} suffix=" نقطة" color="#34d399" />
              <KpiCard label="القطع المباعة" value={money(data.kpis.units.value)} delta={data.kpis.units.delta} color="#fb7185" />
            </div>

            <div className="grid min-w-0 gap-4 xl:grid-cols-[1.7fr_1fr]">
              <section className="panel min-w-0">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="panel-title">الإيرادات والطلبات</h2>
                    <p className="muted mt-0.5">{data.period.start} → {data.period.end} · مقارنة بالفترة السابقة: {pct(data.kpis.revenue.delta)}</p>
                  </div>
                  <span className="pill">تجميع {data.bucket === 'day' ? 'يومي' : data.bucket === 'week' ? 'أسبوعي' : 'شهري'}</span>
                </div>
                <RevenueChart series={data.series} bucket={data.bucket} />
              </section>

              <section className="panel min-w-0">
                <h2 className="panel-title mb-4">قنوات التسويق</h2>
                <ChannelDonut data={data.byChannel} />
              </section>
            </div>

            <div className="grid min-w-0 gap-4 sm:grid-cols-1 xl:grid-cols-3">
              <section className="panel min-w-0">
                <h2 className="panel-title mb-4">الإيرادات حسب القسم</h2>
                <CategoryBars data={data.byCategory} />
              </section>
              <section className="panel min-w-0">
                <h2 className="panel-title mb-4">أعلى المحافظات</h2>
                <GeoBars data={data.byGovernorate} />
              </section>
              <section className="panel min-w-0">
                <h2 className="panel-title mb-4">توزيع حالات الطلبات</h2>
                <ul className="space-y-3">
                  {data.statusSplit.map((row) => {
                    const total = data.statusSplit.reduce((sum, item) => sum + item.count, 0) || 1;
                    const labels = { delivered: 'تم التسليم', shipped: 'تم الشحن', preparing: 'جاري التجهيز', confirmed: 'تم التأكيد', pending: 'قيد الانتظار', cancelled: 'ملغي' };
                    const colors = { delivered: 'bg-mint', shipped: 'bg-sky', preparing: 'bg-violet', confirmed: 'bg-sky', pending: 'bg-amber', cancelled: 'bg-rose' };
                    return (
                      <li key={row.status}>
                        <div className="mb-1 flex items-center justify-between text-xs">
                          <span className="text-slate-300">{labels[row.status] || row.status}</span>
                          <span className="text-slate-400">{row.count} · {((row.count / total) * 100).toFixed(0)}%</span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-night">
                          <div className={`h-full rounded-full ${colors[row.status] || 'bg-slate-500'}`} style={{ width: `${(row.count / total) * 100}%` }} />
                        </div>
                      </li>
                    );
                  })}
                </ul>
                <div className="mt-5 rounded-xl border border-line bg-night p-3 text-xs leading-relaxed text-slate-400">
                  {data.source?.last_error
                    ? `آخر مزامنة فيها مشكلة: ${data.source.last_error}`
                    : `مصدر البيانات: ${data.source?.store || 'مي ستور'} — آخر مزامنة ${data.source?.synced_orders || 0} طلب.`}
                </div>
              </section>
            </div>

            <div className="grid min-w-0 gap-4 xl:grid-cols-[1.4fr_1fr]">
              <section className="panel min-w-0">
                <div className="mb-4 flex items-center justify-between">
                  <h2 className="panel-title">أفضل المنتجات</h2>
                  <span className="pill">مرتبة بالإيرادات</span>
                </div>
                <TopProducts data={data.topProducts} />
              </section>
              <section className="panel min-w-0">
                <div className="mb-4 flex items-center justify-between">
                  <h2 className="panel-title">أحدث الطلبات</h2>
                  <span className="pill">آخر 8 طلبات</span>
                </div>
                <RecentOrders data={data.recentOrders} />
              </section>
            </div>
          </>
        )}
      </main>

      <footer className="mx-auto max-w-7xl px-4 pb-8 text-center text-[11px] text-slate-500 sm:px-6">
        <p>مشروع بورتفوليو تجريبي · React + Node + SQLite · بيانات حقيقية متزامنة من متجر مي ستور</p>
        <p dir="ltr" className="mt-1.5 text-slate-500">© 2026 Mai Mahmoud Kamal Muhammed. All rights reserved.</p>
      </footer>
    </div>
  );
}
