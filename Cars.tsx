import { useEffect, useState, FormEvent } from 'react'
import { z } from 'zod'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { useT } from '../lib/i18n'
type Brand = { id: number; name_en: string; name_ar: string | null }
type Model = { id: number; name_en: string }
type Car = { id: string; year: number | null; mileage_km: number | null; brands: { name_en: string } | null; models: { name_en: string } | null }
const schema = z.object({ brand_id: z.coerce.number().int(), model_id: z.coerce.number().int().optional(), year: z.coerce.number().int().min(1980).max(2100), mileage_km: z.coerce.number().int().min(0) })
export default function Cars() {
  const { t, lang } = useT(); const { uid } = useAuth()
  const [cars, setCars] = useState<Car[] | null>(null); const [brands, setBrands] = useState<Brand[]>([]); const [models, setModels] = useState<Model[]>([])
  const [err, setErr] = useState('')
  const load = async () => {
    const { data, error } = await supabase.from('cars').select('id,year,mileage_km,brands(name_en),models(name_en)').order('created_at', { ascending: false })
    if (error) setErr(error.message); else setCars(data as unknown as Car[])
  }
  useEffect(() => { load(); supabase.from('brands').select('id,name_en,name_ar').order('name_en').then(r => setBrands(r.data ?? [])) }, [])
  async function add(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); setErr('')
    const p = schema.safeParse(Object.fromEntries(new FormData(e.currentTarget))); if (!p.success) return setErr(p.error.issues[0].message)
    const { error } = await supabase.from('cars').insert({ ...p.data, owner_id: uid, is_primary: cars?.length === 0 })
    if (error) setErr(error.message); else { e.currentTarget.reset(); load() }
  }
  return (<section className="grid gap-6">
    <h1 className="text-2xl font-bold">{t('myCars')}</h1>
    {err && <p role="alert" className="text-red-400">{err}</p>}
    {cars === null ? <p>{t('loading')}</p> : cars.length === 0 ? <p className="text-white/60">{t('empty')}</p> :
      <ul className="grid gap-3 sm:grid-cols-2">{cars.map(c => <li key={c.id} className="rounded-lg bg-panel p-4">
        <div className="font-semibold">{c.brands?.name_en} {c.models?.name_en}</div>
        <div className="text-sm text-white/60">{c.year} · {c.mileage_km?.toLocaleString(lang === 'ar' ? 'ar-EG' : 'en-US')} km</div></li>)}</ul>}
    <form onSubmit={add} className="grid gap-3 rounded-lg bg-panel p-4 sm:grid-cols-2">
      <select name="brand_id" required className="rounded bg-navy p-2" onChange={async e => { const r = await supabase.from('models').select('id,name_en').eq('brand_id', e.target.value).order('name_en'); setModels(r.data ?? []) }}>
        <option value="">{t('brand')}</option>{brands.map(b => <option key={b.id} value={b.id}>{lang === 'ar' && b.name_ar ? b.name_ar : b.name_en}</option>)}</select>
      <select name="model_id" className="rounded bg-navy p-2"><option value="">{t('model')}</option>{models.map(m => <option key={m.id} value={m.id}>{m.name_en}</option>)}</select>
      <input name="year" type="number" placeholder={t('year')} className="rounded bg-navy p-2" required />
      <input name="mileage_km" type="number" placeholder={t('km')} className="rounded bg-navy p-2" required />
      <button className="rounded bg-volt p-2 font-semibold sm:col-span-2">{t('addCar')}</button></form>
  </section>)
}
