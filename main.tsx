import { createRoot } from 'react-dom/client'
import { BrowserRouter, Routes, Route, Navigate, Link, NavLink } from 'react-router-dom'
import { AuthProvider, useAuth, Role } from './lib/auth'
import { useT, useL, setLang } from './lib/i18n'
import { configured, supabase } from './lib/supabase'
import Landing from './pages/Landing'
import Login from './pages/Login'
import Cars from './pages/Cars'
import Maintenance from './pages/Maintenance'
import Parts from './pages/Parts'
import Directory from './pages/Directory'
import Notifications from './pages/Notifications'
import Admin from './pages/Admin'
import './index.css'

const ANY: Role[] = ['owner', 'admin', 'dealer_admin', 'supplier', 'workshop']
function Guard({ roles, children }: { roles: Role[]; children: JSX.Element }) {
  const { uid, role, loading } = useAuth(); const { t } = useT()
  if (loading) return <p className="p-8">{t('loading')}</p>
  if (!uid) return <Navigate to="/login" replace />
  if (!role || !roles.includes(role)) return <p className="p-8">{t('denied')}</p>
  return children
}
function Shell({ children }: { children: JSX.Element }) {
  const { t, lang } = useT(); const L = useL(); const { uid, role } = useAuth()
  const links: [string, string][] = [['/cars', t('myCars')], ['/maintenance', L('الصيانة', 'Maintenance')], ['/parts', L('قطع الغيار', 'Parts')], ['/directory', L('الوكلاء والورش', 'Dealers & workshops')], ['/notifications', L('الإشعارات', 'Notifications')]]
  if (role === 'admin') links.push(['/admin', L('الإدارة', 'Admin')])
  return (<div className="min-h-screen">
    <header className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-panel px-5 py-3">
      <Link to="/" className="text-lg font-bold">{t('app')}</Link>
      <nav className="flex flex-wrap items-center gap-4 text-sm">
        {uid && links.map(([to, label]) => <NavLink key={to} to={to} className={({ isActive }) => (isActive ? 'text-volt font-semibold' : 'text-white/80')}>{label}</NavLink>)}
        <button onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')} className="rounded border border-white/20 px-3 py-1">{lang === 'ar' ? 'English' : 'العربية'}</button>
        {uid ? <button onClick={() => supabase.auth.signOut()}>{t('logout')}</button> : <Link to="/login">{t('login')}</Link>}
      </nav></header>
    {!configured && <p className="bg-amber-500/20 p-3 text-sm">{t('noCfg')}</p>}
    <main className="mx-auto max-w-5xl p-5">{children}</main></div>)
}
const g = (el: JSX.Element) => <Guard roles={ANY}>{el}</Guard>
createRoot(document.getElementById('root')!).render(
  <BrowserRouter basename={import.meta.env.BASE_URL}><AuthProvider><Shell><Routes>
    <Route path="/" element={<Landing />} />
    <Route path="/login" element={<Login />} />
    <Route path="/cars" element={g(<Cars />)} />
    <Route path="/maintenance" element={g(<Maintenance />)} />
    <Route path="/parts" element={g(<Parts />)} />
    <Route path="/directory" element={g(<Directory />)} />
    <Route path="/notifications" element={g(<Notifications />)} />
    <Route path="/admin" element={<Guard roles={['admin']}><Admin /></Guard>} />
    <Route path="*" element={<Navigate to="/" replace />} />
  </Routes></Shell></AuthProvider></BrowserRouter>)
