import { useEffect, useState, FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import { useL } from '../lib/i18n'
import { inp, btn, card } from '../lib/ui'
const TABLES = ['dealerships', 'workshops', 'sellers'] as const
const PAGE = 20
export default function Admin() {
  const L = useL(); const [tab, setTab] = useState<'verify' | 'catalog' | 'users'>('verify'); const [err, setErr] = useState('')
  return (<section className="grid gap-5"><h1 className="text-2xl font-bold">{L('لوحة الإدارة', 'Admin')}</h1>
    <div className="flex gap-3">{(['verify', 'catalog', 'users'] as const).map(t => <button key={t} onClick={() => setTab(t)} className={'rounded px-3 py-2 ' + (tab === t ? 'bg-volt' : 'bg-panel')}>{{ verify: L('التوثيق', 'Verification'), catalog: L('كتالوج السيارات', 'Vehicle catalog'), users: L('المستخدمون', 'Users') }[t]}</button>)}</div>
    {err && <p role="alert" className="text-red-400">{err}</p>}
    {tab === 'verify' && <Verify setErr={setErr} />}{tab === 'catalog' && <Catalog setErr={setErr} />}{tab === 'users' && <Users setErr={setErr} />}</section>)
}
function Verify({ setErr }: { setErr: (s: string) => void }) {
  const L = useL(); const [t, setT] = useState<typeof TABLES[number]>('workshops'); const [rows, setRows] = useState<any[] | null>(null)
  const load = () => { setRows(null); supabase.from(t).select('id,name,is_verified,is_demo').order('name').limit(PAGE).then(r => { if (r.error) setErr(r.error.message); setRows(r.data ?? []) }) }
  useEffect(load, [t])
  async function flip(r: any) { const { error } = await supabase.from(t).update({ is_verified: !r.is_verified }).eq('id', r.id); if (error) setErr(error.message); else load() }
  return (<div className="grid gap-3"><select value={t} onChange={e => setT(e.target.value as any)} className={inp}>{TABLES.map(x => <option key={x}>{x}</option>)}</select>
    {rows === null ? <p>…</p> : rows.length === 0 ? <p className="text-white/60">{L('لا توجد سجلات.', 'No records.')}</p> : rows.map(r => <div key={r.id} className={card + ' flex justify-between'}><span>{r.name} {r.is_demo && '(DEMO)'}</span><button className="underline" onClick={() => flip(r)}>{r.is_verified ? L('إلغاء التوثيق', 'Unverify') : L('توثيق', 'Verify')}</button></div>)}</div>)
}
function Catalog({ setErr }: { setErr: (s: string) => void }) {
  const L = useL(); const [brands, setBrands] = useState<any[]>([])
  const load = () => supabase.from('brands').select('id,name_en').order('name_en').then(r => setBrands(r.data ?? []))
  useEffect(() => { load() }, [])
  async function addBrand(e: FormEvent<HTMLFormElement>) { e.preventDefault(); const f = new FormData(e.currentTarget); const { error } = await supabase.from('brands').insert({ name_en: f.get('en'), name_ar: f.get('ar') || null }); if (error) setErr(error.message); else { e.currentTarget.reset(); load() } }
  async function addModel(e: FormEvent<HTMLFormElement>) { e.preventDefault(); const f = new FormData(e.currentTarget); const { error } = await supabase.from('models').insert({ brand_id: Number(f.get('brand')), name_en: f.get('en'), name_ar: f.get('ar') || null }); if (error) setErr(error.message); else e.currentTarget.reset() }
  return (<div className="grid gap-4 sm:grid-cols-2">
    <form onSubmit={addBrand} className={card + ' grid gap-2'}><b>{L('ماركة جديدة', 'New brand')}</b><input name="en" required placeholder="English" className={inp} /><input name="ar" placeholder="عربي" className={inp} /><button className={btn}>{L('إضافة', 'Add')}</button></form>
    <form onSubmit={addModel} className={card + ' grid gap-2'}><b>{L('موديل جديد', 'New model')}</b><select name="brand" required className={inp}>{brands.map(b => <option key={b.id} value={b.id}>{b.name_en}</option>)}</select><input name="en" required placeholder="English" className={inp} /><input name="ar" placeholder="عربي" className={inp} /><button className={btn}>{L('إضافة', 'Add')}</button></form></div>)
}
function Users({ setErr }: { setErr: (s: string) => void }) {
  const L = useL(); const [page, setPage] = useState(0); const [q, setQ] = useState(''); const [rows, setRows] = useState<any[] | null>(null)
  const load = () => { setRows(null); let b = supabase.from('profiles').select('id,full_name,role').range(page * PAGE, page * PAGE + PAGE - 1); if (q) b = b.ilike('full_name', `%${q.replace(/[%,()]/g, '')}%`); b.then(r => { if (r.error) setErr(r.error.message); setRows(r.data ?? []) }) }
  useEffect(load, [page, q])
  async function setRole(id: string, role: string) { const { error } = await supabase.from('profiles').update({ role }).eq('id', id); if (error) setErr(error.message); else load() }
  return (<div className="grid gap-3"><input value={q} onChange={e => { setPage(0); setQ(e.target.value) }} placeholder={L('بحث بالاسم', 'Search by name')} className={inp} />
    {rows === null ? <p>…</p> : rows.map(r => <div key={r.id} className={card + ' flex items-center justify-between gap-3'}><span>{r.full_name || r.id.slice(0, 8)}</span>
      <select value={r.role} onChange={e => setRole(r.id, e.target.value)} className="rounded bg-navy p-2">{['owner', 'dealer_admin', 'supplier', 'workshop', 'admin'].map(x => <option key={x}>{x}</option>)}</select></div>)}
    <div className="flex gap-3"><button disabled={page === 0} onClick={() => setPage(page - 1)} className={btn}>‹</button><button disabled={!rows || rows.length < PAGE} onClick={() => setPage(page + 1)} className={btn}>›</button></div></div>)
}
