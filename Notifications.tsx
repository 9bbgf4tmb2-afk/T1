import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useL } from '../lib/i18n'
import { useAuth } from '../lib/auth'
import { card } from '../lib/ui'
const CATS: Record<string, string> = { maintenance: 'تذكيرات الصيانة', dealer_announcement: 'إعلانات الوكلاء', part_availability: 'توفر القطع', price_change: 'تغير الأسعار', booking: 'الحجوزات', expiry: 'انتهاء التأمين والرخصة', promotion: 'العروض', emergency: 'تنبيهات الطوارئ' }
export default function Notifications() {
  const L = useL(); const { uid } = useAuth(); const [rows, setRows] = useState<any[] | null>(null); const [prefs, setPrefs] = useState<Record<string, boolean>>({}); const [err, setErr] = useState('')
  const load = async () => {
    const n = await supabase.from('notifications').select('*').order('created_at', { ascending: false }).limit(50); if (n.error) setErr(n.error.message); setRows(n.data ?? [])
    const p = await supabase.from('notification_prefs').select('category,push_enabled'); setPrefs(Object.fromEntries((p.data ?? []).map((x: any) => [x.category, x.push_enabled])))
  }
  useEffect(() => { load() }, [])
  async function toggle(cat: string) { const v = !(prefs[cat] ?? true); setPrefs({ ...prefs, [cat]: v }); const { error } = await supabase.from('notification_prefs').upsert({ user_id: uid, category: cat, push_enabled: v }); if (error) setErr(error.message) }
  async function read(id: string) { await supabase.from('notifications').update({ read_at: new Date().toISOString() }).eq('id', id); load() }
  return (<section className="grid gap-5">
    <h1 className="text-2xl font-bold">{L('الإشعارات', 'Notifications')}</h1>{err && <p role="alert" className="text-red-400">{err}</p>}
    {rows === null ? <p>{L('جار التحميل…', 'Loading…')}</p> : rows.length === 0 ? <p className="text-white/60">{L('لا توجد إشعارات.', 'No notifications.')}</p> :
      <ul className="grid gap-2">{rows.map(n => <li key={n.id} className={card + (n.read_at ? ' opacity-60' : '')}><div className="font-semibold">{n.title}</div><div className="text-sm">{n.body}</div>{!n.read_at && <button onClick={() => read(n.id)} className="mt-1 text-sm underline">{L('تمت القراءة', 'Mark read')}</button>}</li>)}</ul>}
    <h2 className="text-xl font-bold">{L('تفضيلات الإشعارات', 'Preferences')}</h2>
    <div className={card + ' grid gap-2 sm:grid-cols-2'}>{Object.entries(CATS).map(([k, v]) => <label key={k} className="flex items-center gap-2"><input type="checkbox" checked={prefs[k] ?? true} onChange={() => toggle(k)} />{L(v, k.replace('_', ' '))}</label>)}</div>
  </section>)
}
