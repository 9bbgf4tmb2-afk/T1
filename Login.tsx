import { useState, FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { z } from 'zod'
import { supabase } from '../lib/supabase'
import { useT } from '../lib/i18n'
const schema = z.object({ email: z.string().email(), password: z.string().min(8) })
export default function Login() {
  const { t } = useT(); const nav = useNavigate()
  const [mode, setMode] = useState<'in' | 'up'>('in'); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false)
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); setErr('')
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>
    const p = schema.safeParse(f); if (!p.success) return setErr(p.error.issues[0].message)
    setBusy(true)
    const { error } = mode === 'in' ? await supabase.auth.signInWithPassword(p.data) : await supabase.auth.signUp(p.data)
    setBusy(false); if (error) setErr(error.message); else nav('/cars')
  }
  return (<form onSubmit={submit} className="mx-auto mt-10 grid max-w-sm gap-3 rounded-lg bg-panel p-6">
    <h1 className="text-xl font-bold">{mode === 'in' ? t('login') : t('signup')}</h1>
    <input name="email" type="email" placeholder={t('email')} className="rounded bg-navy p-2" dir="ltr" required />
    <input name="password" type="password" placeholder={t('password')} className="rounded bg-navy p-2" dir="ltr" required minLength={8} />
    {err && <p role="alert" className="text-sm text-red-400">{err}</p>}
    <button disabled={busy} className="rounded bg-volt p-2 font-semibold disabled:opacity-50">{mode === 'in' ? t('login') : t('signup')}</button>
    <button type="button" className="text-sm underline" onClick={() => setMode(mode === 'in' ? 'up' : 'in')}>{mode === 'in' ? t('signup') : t('login')}</button>
  </form>)
}
