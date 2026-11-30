import { Link } from 'react-router-dom'
import { useL } from '../lib/i18n'
import { useAuth } from '../lib/auth'
import { btn } from '../lib/ui'
export default function Landing() {
  const L = useL(); const { uid } = useAuth()
  return (<section className="grid gap-6 py-10">
    <h1 className="max-w-2xl text-4xl font-bold leading-tight">{L('كل احتياجات عربيتك في مكان واحد', 'Everything your car needs, in one place')}</h1>
    <p className="max-w-xl text-white/70">{L('تذكيرات صيانة بالتاريخ أو الكيلومترات، بحث ومقارنة أسعار قطع الغيار، وحجز مواعيد عند الوكلاء والورش.', 'Maintenance reminders by date or mileage, spare-parts search and price comparison, and bookings with dealers and workshops.')}</p>
    <div><Link to={uid ? '/cars' : '/login'} className={btn + ' inline-block'}>{uid ? L('افتح لوحتي', 'Open my dashboard') : L('ابدأ الآن', 'Get started')}</Link></div>
  </section>)
}
