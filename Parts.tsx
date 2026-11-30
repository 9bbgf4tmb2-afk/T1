import { useEffect, useState, FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import { useL } from '../lib/i18n'
import { inp, btn, card, badge } from '../lib/ui'
const COND: Record<string, string> = { original: 'أصلي', oem: 'OEM', aftermarket: 'تجاري', used: 'مستعمل' }
export default function Parts() {
  const L = useL(); const [cars, setCars] = useState<any[]>([]); const [rows, setRows] = useState<any[] | null>(null)
  const [compat, setCompat] = useState<Set<string> | null>(null); const [sort, setSort] = useState('price_egp'); const [cond, setCond] = useState(''); const [err, setErr] = useState(''); const [note, setNote] = useState('')
  useEffect(() => { supabase.from('cars').select('id,year,trim_id,brands(name_en),models(name_en)').then(r => setCars(r.data ?? [])) }, [])
  async function search(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); setErr(''); setNote(''); setRows(null)
    const f = new FormData(e.currentTarget); const q = ((f.get('q') as string) ?? '').trim().replace(/[%,()]/g, ''); const car = cars.find(c => c.id === f.get('car'))
    let qb = supabase.from('part_offers').select('*')
    if (q) qb = qb.or(`name_en.ilike.%${q}%,name_ar.ilike.%${q}%,oem_number.ilike.%${q}%`)
    const r = await qb.limit(100); if (r.error) { setErr(r.error.message); return setRows([]) }
    let ids: Set<string> | null = null
    if (car) {
      if (!car.trim_id) setNote(L('هذه السيارة غير مرتبطة بفئة (trim)، لذلك لا يمكن تأكيد التوافق.', 'This car has no trim linked, so compatibility cannot be verified.'))
      else { const c = await supabase.from('part_compatibility').select('part_id').eq('trim_id', car.trim_id); ids = new Set((c.data ?? []).map((x: any) => x.part_id)) }
    }
    setCompat(ids); setRows(r.data)
  }
  const shown = (rows ?? []).filter(o => (!cond || o.condition === cond) && (!compat || compat.has(o.part_id)))
    .sort((a, b) => (sort === 'price_egp' ? a.price_egp - b.price_egp : sort === 'rating' ? (b.seller_rating ?? 0) - (a.seller_rating ?? 0) : b.updated_at.localeCompare(a.updated_at)))
  return (<section className="grid gap-5">
    <h1 className="text-2xl font-bold">{L('البحث عن قطع الغيار', 'Spare parts search')}</h1>
    <form onSubmit={search} className={card + ' grid gap-3 sm:grid-cols-3'}>
      <input name="q" placeholder={L('اسم القطعة أو رقم OEM', 'Part name or OEM number')} className={inp + ' sm:col-span-2'} />
      <select name="car" className={inp}><option value="">{L('كل السيارات (التوافق غير مؤكد)', 'Any car (compatibility unchecked)')}</option>{cars.map(c => <option key={c.id} value={c.id}>{c.brands?.name_en} {c.models?.name_en} {c.year}</option>)}</select>
      <button className={btn + ' sm:col-span-3'}>{L('بحث', 'Search')}</button></form>
    {err && <p role="alert" className="text-red-400">{err}</p>}{note && <p className="text-amber-300 text-sm">{note}</p>}
    {rows && <div className="flex flex-wrap gap-3 text-sm">
      <select value={cond} onChange={e => setCond(e.target.value)} className="rounded bg-panel p-2"><option value="">{L('كل الحالات', 'All conditions')}</option>{Object.entries(COND).map(([k, v]) => <option key={k} value={k}>{L(v, k)}</option>)}</select>
      <select value={sort} onChange={e => setSort(e.target.value)} className="rounded bg-panel p-2"><option value="price_egp">{L('الأرخص', 'Lowest price')}</option><option value="rating">{L('الأعلى تقييمًا', 'Top rated')}</option><option value="updated_at">{L('الأحدث', 'Recently updated')}</option></select></div>}
    {rows === null ? null : shown.length === 0 ? <p className="text-white/60">{L('لا توجد عروض مطابقة.', 'No matching offers.')}</p> :
      <div className="overflow-x-auto"><table className="w-full min-w-[640px] text-start text-sm"><thead className="text-white/60"><tr>{[L('القطعة', 'Part'), L('البائع', 'Seller'), L('الحالة', 'Condition'), L('السعر', 'Price'), L('التوافق', 'Compat.'), L('آخر تحديث', 'Updated')].map(h => <th key={h} className="p-2 text-start">{h}</th>)}</tr></thead>
        <tbody>{shown.map(o => <tr key={o.id} className="border-t border-white/10">
          <td className="p-2">{L(o.name_ar || o.name_en, o.name_en)}<div className="text-xs text-white/50" dir="ltr">{o.oem_number}</div></td>
          <td className="p-2">{o.seller_name} {o.seller_verified && <span className={badge + ' bg-volt/30'}>{L('موثّق', 'Verified')}</span>} {o.is_demo && <span className={badge + ' bg-amber-500/30'}>DEMO</span>}<div className="text-xs text-white/50">{o.seller_rating ? `★ ${o.seller_rating}` : L('بلا تقييم', 'No rating')}</div></td>
          <td className="p-2">{L(COND[o.condition], o.condition)}{!o.in_stock && <span className="text-red-400"> · {L('غير متاح', 'Out of stock')}</span>}</td>
          <td className="p-2 font-semibold">{o.price_egp} {L('ج.م', 'EGP')}</td>
          <td className="p-2">{compat ? L('متوافق (مؤكد)', 'Verified') : L('غير مؤكد', 'Unverified')}</td>
          <td className="p-2">{new Date(o.updated_at).toLocaleDateString()}</td></tr>)}</tbody></table></div>}
  </section>)
}
