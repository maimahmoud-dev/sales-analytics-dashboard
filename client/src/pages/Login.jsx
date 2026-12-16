import { useState } from 'react';

const DEMO_EMAIL = 'demo@maistore.dev';
const DEMO_PASSWORD = 'mai1234';

export default function Login({ onSuccess }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async (event, preset) => {
    if (event) event.preventDefault();
    const creds = preset || { email, password };
    setError('');
    if (!creds.email.trim() || !creds.password) {
      setError('اكتب الإيميل وكلمة المرور');
      return;
    }
    setLoading(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: creds.email.trim(), password: creds.password })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'مش قادر أسجل الدخول دلوقتي');
      onSuccess(data.user);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const demoLogin = () => {
    setEmail(DEMO_EMAIL);
    setPassword(DEMO_PASSWORD);
    submit(null, { email: DEMO_EMAIL, password: DEMO_PASSWORD });
  };

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-6 text-center">
          <span className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-2xl bg-mint/15 text-mint">
            <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 19V5m0 14h16M8 15l4-5 3 3 4-6" />
            </svg>
          </span>
          <h1 className="font-display text-xl font-bold text-slate-50">تحليلات مبيعات مي ستور</h1>
          <p className="mt-1 text-xs text-slate-400">سجل الدخول عشان تشوف أرقام المتجر</p>
        </div>

        <form onSubmit={submit} className="panel space-y-4">
          {error && (
            <p className="rounded-xl border border-rose/30 bg-rose/10 px-3 py-2 text-xs font-semibold text-rose">{error}</p>
          )}
          <div>
            <label className="muted mb-1.5 block font-semibold" htmlFor="email">الإيميل</label>
            <input
              id="email"
              type="email"
              autoComplete="username"
              className="w-full rounded-xl border border-line bg-night px-3 py-2.5 text-sm text-slate-100 placeholder:text-slate-600 focus:border-mint focus:outline-none focus:ring-2 focus:ring-mint/20"
              placeholder="name@example.com"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </div>
          <div>
            <label className="muted mb-1.5 block font-semibold" htmlFor="password">كلمة المرور</label>
            <input
              id="password"
              type="password"
              autoComplete="current-password"
              className="w-full rounded-xl border border-line bg-night px-3 py-2.5 text-sm text-slate-100 placeholder:text-slate-600 focus:border-mint focus:outline-none focus:ring-2 focus:ring-mint/20"
              placeholder="••••••••"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </div>
          <button type="submit" disabled={loading} className="w-full rounded-xl bg-mint px-4 py-2.5 text-sm font-bold text-night transition hover:bg-mint/90 disabled:opacity-60">
            {loading ? 'جاري الدخول...' : 'دخول'}
          </button>
        </form>

        <div className="panel mt-4 space-y-3">
          <p className="text-xs text-slate-400">
            <span className="font-bold text-slate-200">بيانات الدخول للتجربة:</span>{' '}
            <span dir="ltr" className="font-mono text-[11px] text-slate-300">{DEMO_EMAIL} / {DEMO_PASSWORD}</span>
          </p>
          <button
            type="button"
            onClick={demoLogin}
            disabled={loading}
            className="w-full rounded-xl border border-mint/40 bg-mint/10 px-4 py-2.5 text-sm font-bold text-mint transition hover:bg-mint/15 disabled:opacity-60"
          >
            دخول تجريبي
          </button>
          <p className="text-[11px] leading-relaxed text-slate-500">
            مشروع بورتفوليو: الأرقام جاية من قاعدة بيانات متجر مي ستور الحقيقية.
          </p>
        </div>
      </div>
    </div>
  );
}
