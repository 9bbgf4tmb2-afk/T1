import { useEffect, useState, FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import { useL } from '../lib/i18n'
import { inp, btn, card, badge } from '../lib/ui'
const ITEMS: Record<string, string> = { engine_oil: 'زيت المحرك', oil_filter: 'فلتر الزيت', air_filter: 'فلتر الهواء', brake_pads: 'تيل الفرامل', brake_discs: 'اسطوانات الفرامل', tires: 'الإطارات', battery: 'البطارية', coolant: 'مياه الرادياتير', transmission_oil: 'زيت الفتيس', timing_belt: 'سير الكام', insurance: 'انتهاء التأمين', license: 'انتهاء الرخصة', inspection: 'الفحص الدوري' }
export default function Maintenance() {
  const L = useL(); const [cars, setCars] = useState<any[]>([]); const [rows, setRows] = useState<any[] | null>(null); const [err, setErr] = useState('')
  const load = async () => {
    const c = await supabase.from('cars').select('id,year,mileage_km,brands(name_en),models(name_en)'); setCars(c.data ?? [])
    const r = await supabase.from('maintenance_items').select('*').order('due_date', { ascending: true, nullsFirst: false })
    if (r.error) setErr(r.error.message); else setRows(r.data)
  }
  useEffect(() => { load() }, [])
  const car = (id: string) => cars.find(c => c.id === id)
  const overdue = (m: any) => (m.due_date && m.due_date <= new Date().toISOString().slice(0, 10)) || (m.due_mileage_km != null && (car(m.car_id)?.mileage_km ?? 0) >= m.due_mileage_km)
  async function add(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); setErr(''); const f = new FormData(e.currentTarget)
    const due_date = (f.get('due_date') as string) || null; const km = f.get('due_mileage_km') as string
    if (!due_date && !km) return setErr(L('حدد تاريخًا أو كيلومترات', 'Set a date or a mileage'))
    const { error } = await supabase.from('maintenance_items').insert({ car_id: f.get('car_id'), item: f.get('item'), due_date, due_mileage_km: km ? Number(km) : null, kind: due_date && km ? 'both' : due_date ? 'date' : 'mileage' })
    if (error) setErr(error.message); else { e.currentTarget.reset(); load() }
  }
  async function setKm(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); const f = new FormData(e.currentTarget)
    const { error } = await supabase.from('cars').update({ mileage_km: Number(f.get('km')) }).eq('id', f.get('car_id') as string)
    if (error) setErr(error.message); else load()
  }
  async function done(id: string) { const { error } = await supabase.from('maintenance_items').delete().eq('id', id); if (error) setErr(error.message); else load() }
  if (!cars.length && rows) return <p className="text-white/60">{L('أضف سيارة أولًا من صفحة سياراتي.', 'Add a car first from My cars.')}</p>
  const sel = <select name="car_id" required className={inp}>{cars.map(c => <option key={c.id} value={c.id}>{c.brands?.name_en} {c.models?.name_en} {c.year}</option>)}</select>
  return (<section className="grid gap-6">
    <h1 className="text-2xl font-bold">{L('جدول الصيانة', 'Maintenance schedule')}</h1>
    {err && <p role="alert" className="text-red-400">{err}</p>}
    <form onSubmit={add} className={card + ' grid gap-3 sm:grid-cols-2'}>
      {sel}
      <select name="item" className={inp}>{Object.entries(ITEMS).map(([k, v]) => <option key={k} value={k}>{L(v, k.replace('_', ' '))}</option>)}</select>
      <label className="text-sm">{L('التاريخ', 'Due date')}<input name="due_date" type="date" className={inp} /></label>
      <label className="text-sm">{L('عند كم كم', 'Due at (km)')}<input name="due_mileage_km" type="number" min={0} className={inp} /></label>
      <button className={btn + ' sm:col-span-2'}>{L('إضافة تذكير', 'Add reminder')}</button></form>
    <form onSubmit={setKm} className={card + ' grid gap-3 sm:grid-cols-3'}>{sel}<input name="km" type="number" min={0} required placeholder={L('العداد الحالي', 'Current odometer')} className={inp} /><button className={btn}>{L('تحديث العداد', 'Update odometer')}</button></form>
    {rows === null ? <p>{L('جار التحميل…', 'Loading…')}</p> : rows.length === 0 ? <p className="text-white/60">{L('لا توجد تذكيرات.', 'No reminders yet.')}</p> :
      <ul className="grid gap-3">{rows.map(m => <li key={m.id} className={card + ' flex items-center justify-between gap-3'}>
        <div><div className="font-semibold">{L(ITEMS[m.item], m.item)}</div>
          <div className="text-sm text-white/60">{m.due_date ?? ''} {m.due_mileage_km ? `· ${m.due_mileage_km} km` : ''}</div></div>
        <span className={badge + (overdue(m) ? ' bg-red-500/30' : ' bg-emerald-500/20')}>{overdue(m) ? L('مستحق', 'Due') : L('قادم', 'Upcoming')}</span>
        <button onClick={() => done(m.id)} className="text-sm underline">{L('تم', 'Done')}</button></li>)}</ul>}
  </section>)
}
