import { createContext, useContext, useEffect, useState, ReactNode } from 'react'
import { supabase } from './supabase'
export type Role = 'owner' | 'dealer_admin' | 'supplier' | 'workshop' | 'admin'
type Ctx = { uid: string | null; role: Role | null; loading: boolean }
const C = createContext<Ctx>({ uid: null, role: null, loading: true })
export const useAuth = () => useContext(C)
export function AuthProvider({ children }: { children: ReactNode }) {
  const [s, set] = useState<Ctx>({ uid: null, role: null, loading: true })
  useEffect(() => {
    const load = async (uid: string | null) => {
      if (!uid) return set({ uid: null, role: null, loading: false })
      const { data } = await supabase.from('profiles').select('role').eq('id', uid).single()
      set({ uid, role: (data?.role as Role) ?? 'owner', loading: false })
    }
    supabase.auth.getSession().then(({ data }) => load(data.session?.user.id ?? null))
    const { data: sub } = supabase.auth.onAuthStateChange((_e, ses) => { load(ses?.user.id ?? null) })
    return () => sub.subscription.unsubscribe()
  }, [])
  return <C.Provider value={s}>{children}</C.Provider>
}
