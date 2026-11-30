import { useEffect, useState, FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import { useL } from '../lib/i18n'
import { useAuth } from '../lib/auth'
import { inp, btn, card, badge } from '../lib/ui'
export default function Directory() {
  const L = useL(); const { uid } = useAuth(); const [tab, setTab] = useState<'dealerships' | 'workshops'>('workshops')
  const [list, setList] = useState<any[] | null>(null); const [cars, setCars] = useState<any[]>([]); const [mine, setMine] = useState<any[]>([]); const [open, setOpen] = useState(''); const [gov, setGov] = useState(''); const [err, setErr] = useState('')
  const loadMine = async () => { const r = await supabase.from('bookings').select('id,starts_at,status,workshops(name),dealerships(name)').order('starts_at', { ascending: false }); setMine(r.data ?? []) }
  useEffect(() => { supabase.from('cars').select('id,year,brands(name_en),models(name_en)').then(r => setCars(r.data ?? [])); loadMine() }, [])
  useEffect(() => { setList(null); let q = supabase.from(tab).select('*').order('is_verified', { ascending: false }).limit(50); if (gov) q = q.ilike('governorate', `%${gov}%`); q.then(r => { if (r.error) setErr(r.error.message); setList(r.data ?? []) }) }, [tab, gov])
  async function book(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); setErr(''); const f = new FormData(e.currentTarget)
    const when = f.get('starts_at') as string; if (new Date(when) < new Date()) return setErr(L('اختر موعدًا في المستقبل', 'Pick a future time'))
    const { error } = await supabase.from('bookings').insert({ user_id: uid, car_id: f.get('car_id') || null, [tab === 'workshops' ? 'workshop_id' : 'dealership_id']: open, starts_at: new Date(when).toISOString(), notes: f.get('notes') || null })
    if (error) setErr(error.message); else { setOpen(''); loadMine() }
  }
  const stat: Record<string, string> = { pending: 'قيد الانتظار', confirmed: 'مؤكد', rejected: 'مرفوض', completed: 'مكتمل', cancelled: 'ملغي' }
  return (<section className="grid gap-5">
    <div className="flex flex-wrap gap-3">{(['workshops', 'dealerships'] as const).map(t => <button key={t} onClick={() => setTab(t)} className={'rounded px-3 py-2 ' + (tab === t ? 'bg-volt' : 'bg-panel')}>{t === 'workshops' ? L('الورش والميكانيكية', 'Workshops') : L('الوكلاء', 'Dealerships')}</button>)}
      <input value={gov} onChange={e => setGov(e.target.value)} placeholder={L('المحافظة', 'Governorate')} className="rounded bg-panel p-2" /></div>
    {err && <p role="alert" className="text-red-400">{err}</p>}
    {list === null ? <p>{L('جار التحميل…', 'Loading…')}</p> : list.length === 0 ? <p className="text-white/60">{L('لا توجد نتائج مسجلة بعد.', 'No listings yet.')}</p> :
      <ul className="grid gap-3 sm:grid-cols-2">{list.map(b => <li key={b.id} className={card}>
        <div className="font-semibold">{b.name} {b.is_verified && <span className={badge + ' bg-volt/30'}>{L('موثّق', 'Verified')}</span>} {b.is_demo && <span className={badge + ' bg-amber-500/30'}>DEMO</span>}</div>
        <div className="text-sm text-white/60">{[b.city, b.governorate].filter(Boolean).join('، ')}</div>
        {b.phone && <a className="text-sm underline" dir="ltr" href={`tel:${b.phone}`}>{b.phone}</a>}
        <div><button className="mt-2 text-sm underline" onClick={() => setOpen(open === b.id ? '' : b.id)}>{L('احجز موعد', 'Book')}</button></div>
        {open === b.id && <form onSubmit={book} className="mt-3 grid gap-2"><select name="car_id" className={inp}><option value="">{L('بدون سيارة', 'No car')}</option>{cars.map(c => <option key={c.id} value={c.id}>{c.brands?.name_en} {c.models?.name_en} {c.year}</option>)}</select>
          <input name="starts_at" type="datetime-local" required className={inp} /><input name="notes" placeholder={L('ملاحظات', 'Notes')} className={inp} /><button className={btn}>{L('إرسال الحجز', 'Submit booking')}</button></form>}
      </li>)}</ul>}
    <h2 className="text-xl font-bold">{L('حجوزاتي', 'My bookings')}</h2>
    {mine.length === 0 ? <p className="text-white/60">{L('لا توجد حجوزات.', 'No bookings.')}</p> : <ul className="grid gap-2">{mine.map(m => <li key={m.id} className={card + ' flex justify-between'}><span>{m.workshops?.name ?? m.dealerships?.name} · {new Date(m.starts_at).toLocaleString()}</span><span className={badge + ' bg-white/10'}>{L(stat[m.status], m.status)}</span></li>)}</ul>}
  </section>)
}
