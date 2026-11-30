import { useSyncExternalStore } from 'react'
type L = 'ar' | 'en'
const dict = {
  ar: { app:'أوتو كير مصر', login:'تسجيل الدخول', signup:'إنشاء حساب', email:'البريد الإلكتروني', password:'كلمة المرور', logout:'خروج', myCars:'سياراتي', addCar:'إضافة سيارة', brand:'الماركة', model:'الموديل', year:'سنة الصنع', km:'عداد الكيلومترات', save:'حفظ', empty:'لا توجد سيارات بعد. أضف سيارتك الأولى.', loading:'جار التحميل…', noCfg:'لم يتم ضبط Supabase. أضف بيانات الاتصال في ملف .env', denied:'ليس لديك صلاحية لهذه الصفحة' },
  en: { app:'AutoCare Egypt', login:'Log in', signup:'Create account', email:'Email', password:'Password', logout:'Log out', myCars:'My cars', addCar:'Add car', brand:'Brand', model:'Model', year:'Year', km:'Odometer (km)', save:'Save', empty:'No cars yet. Add your first car.', loading:'Loading…', noCfg:'Supabase is not configured. Add credentials to .env', denied:'You do not have access to this page' },
}
let lang: L = (localStorage.getItem('lang') as L) || 'ar'; const subs = new Set<() => void>()
export function setLang(l: L) { lang = l; localStorage.setItem('lang', l); document.documentElement.lang = l; document.documentElement.dir = l === 'ar' ? 'rtl' : 'ltr'; subs.forEach(f => f()) }
export function useT() { const l = useSyncExternalStore(f => { subs.add(f); return () => subs.delete(f) }, () => lang); return { lang: l, t: (k: keyof typeof dict.ar) => dict[l][k] } }
setLang(lang)
export function useL() { const { lang } = useT(); return (ar: string, en: string) => (lang === 'ar' ? ar : en) }
