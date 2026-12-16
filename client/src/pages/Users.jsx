import { useEffect, useState } from 'react';
import { fetchUsers, createUser, updateUser, deleteUser } from '../lib/api';

const ROLE_LABEL = { admin: 'أدمن', viewer: 'مشاهد' };

const emptyForm = { name: '', email: '', password: '', role: 'viewer' };

export default function Users({ me, onBack }) {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState(emptyForm);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = async () => {
    try {
      const payload = await fetchUsers();
      setUsers(payload.users);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    setNotice('');
    if (!form.email.trim() || !form.password) {
      setError('اكتب الإيميل وكلمة المرور');
      return;
    }
    setBusy(true);
    try {
      const payload = await createUser(form);
      setUsers((list) => [...list, payload.user]);
      setForm(emptyForm);
      setNotice(`تمت إضافة ${payload.user.email}`);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const toggle = async (user) => {
    setError('');
    setNotice('');
    try {
      const payload = await updateUser(user.id, { active: !user.active });
      setUsers((list) => list.map((row) => (row.id === payload.user.id ? payload.user : row)));
      setNotice(payload.user.active ? `تم تفعيل ${payload.user.email}` : `تم إيقاف ${payload.user.email}`);
    } catch (err) {
      setError(err.message);
    }
  };

  const remove = async (user) => {
    if (!window.confirm(`متأكدة إنك عايزة تحذفي ${user.email}؟`)) return;
    setError('');
    setNotice('');
    try {
      await deleteUser(user.id);
      setUsers((list) => list.filter((row) => row.id !== user.id));
      setNotice(`تم حذف ${user.email}`);
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="min-h-screen">
      <header className="border-b border-line bg-slate2/60 backdrop-blur">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <div>
            <h1 className="font-display text-base font-bold text-slate-50">المستخدمين</h1>
            <p className="text-[11px] text-slate-400">تضيفي حد يشوف اللوحة، وتوقفيه أو تحذفيه في أي وقت</p>
          </div>
          <button type="button" onClick={onBack} className="pill hover:border-mint/40 hover:text-mint">
            رجوع للتحليلات
          </button>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl space-y-4 px-3 py-5 sm:px-6 sm:py-6">
        {error && <div className="rounded-xl border border-rose/30 bg-rose/10 px-4 py-3 text-sm text-rose">{error}</div>}
        {notice && <div className="rounded-xl border border-mint/30 bg-mint/10 px-4 py-3 text-sm text-mint">{notice}</div>}

        <form onSubmit={submit} className="panel space-y-4">
          <h2 className="panel-title">إضافة مستخدم</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="muted mb-1.5 block font-semibold" htmlFor="user-name">الاسم</label>
              <input
                id="user-name"
                className="w-full rounded-xl border border-line bg-night px-3 py-2.5 text-sm text-slate-100 placeholder:text-slate-600 focus:border-mint focus:outline-none focus:ring-2 focus:ring-mint/20"
                placeholder="اسم الشخص"
                value={form.name}
                onChange={(event) => setForm({ ...form, name: event.target.value })}
              />
            </div>
            <div>
              <label className="muted mb-1.5 block font-semibold" htmlFor="user-email">الإيميل</label>
              <input
                id="user-email"
                type="email"
                dir="ltr"
                className="w-full rounded-xl border border-line bg-night px-3 py-2.5 text-left text-sm text-slate-100 placeholder:text-slate-600 focus:border-mint focus:outline-none focus:ring-2 focus:ring-mint/20"
                placeholder="name@example.com"
                value={form.email}
                onChange={(event) => setForm({ ...form, email: event.target.value })}
              />
            </div>
            <div>
              <label className="muted mb-1.5 block font-semibold" htmlFor="user-password">كلمة المرور</label>
              <input
                id="user-password"
                type="text"
                dir="ltr"
                className="w-full rounded-xl border border-line bg-night px-3 py-2.5 text-left text-sm text-slate-100 placeholder:text-slate-600 focus:border-mint focus:outline-none focus:ring-2 focus:ring-mint/20"
                placeholder="8 حروف على الأقل"
                value={form.password}
                onChange={(event) => setForm({ ...form, password: event.target.value })}
              />
            </div>
            <div>
              <label className="muted mb-1.5 block font-semibold" htmlFor="user-role">الصلاحية</label>
              <select
                id="user-role"
                className="w-full rounded-xl border border-line bg-night px-3 py-2.5 text-sm text-slate-100 focus:border-mint focus:outline-none focus:ring-2 focus:ring-mint/20"
                value={form.role}
                onChange={(event) => setForm({ ...form, role: event.target.value })}
              >
                <option value="viewer">مشاهد — يشوف الأرقام بس</option>
                <option value="admin">أدمن — يشوف ويضيف مستخدمين</option>
              </select>
            </div>
          </div>
          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-xl bg-mint px-4 py-2.5 text-sm font-bold text-night transition hover:bg-mint/90 disabled:opacity-60 sm:w-auto"
          >
            {busy ? 'جاري الإضافة...' : 'إضافة مستخدم'}
          </button>
          <p className="text-[11px] leading-relaxed text-slate-500">
            كلمة المرور بتتخزن مشفرة (bcrypt)، ومش بترجع تاني في أي رد من السيرفر.
          </p>
        </form>

        <section className="panel">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="panel-title">المستخدمين الحاليين</h2>
            <span className="pill">{users.length}</span>
          </div>

          {loading && <p className="muted">جاري التحميل...</p>}

          <ul className="space-y-3">
            {users.map((user) => {
              const isMe = me && user.id === me.id;
              return (
                <li key={user.id} className="rounded-xl border border-line bg-night px-3 py-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-100">
                        {user.name}
                        {isMe && <span className="ms-2 text-[11px] font-normal text-slate-500">(انت)</span>}
                      </p>
                      <p dir="ltr" className="truncate text-left text-[11px] text-slate-400">{user.email}</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className={`pill ${user.role === 'admin' ? 'border-violet/40 text-violet' : ''}`}>{ROLE_LABEL[user.role] || user.role}</span>
                      <span className={`pill ${user.active ? 'border-mint/40 text-mint' : 'border-rose/40 text-rose'}`}>
                        {user.active ? 'نشط' : 'موقوف'}
                      </span>
                    </div>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => toggle(user)}
                      disabled={isMe || user.seeded === 'demo'}
                      className="rounded-lg border border-line px-2.5 py-1 text-[11px] font-semibold text-slate-300 transition hover:border-amber/40 hover:text-amber disabled:opacity-40"
                    >
                      {user.active ? 'إيقاف' : 'تفعيل'}
                    </button>
                    <button
                      type="button"
                      onClick={() => remove(user)}
                      disabled={isMe || user.seeded === 'demo'}
                      className="rounded-lg border border-line px-2.5 py-1 text-[11px] font-semibold text-slate-300 transition hover:border-rose/40 hover:text-rose disabled:opacity-40"
                    >
                      حذف
                    </button>
                    {user.seeded === 'demo' && (
                      <span className="text-[10px] text-slate-500">حساب تجريبي للبورتفوليو — مش بيتوقف</span>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      </main>

      <footer className="mx-auto max-w-5xl px-4 pb-8 text-center text-[11px] text-slate-500 sm:px-6">
        <p dir="ltr" className="text-slate-500">© 2026 Mai Mahmoud Kamal Muhammed. All rights reserved.</p>
      </footer>
    </div>
  );
}
