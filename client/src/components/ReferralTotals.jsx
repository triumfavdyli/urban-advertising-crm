import { Building2, CircleCheck, Hourglass } from 'lucide-react'
import t from '../i18n'
import StatCard from './StatCard'

export default function ReferralTotals({ totals }) {
  return (
    <dl className="grid gap-4 sm:grid-cols-3">
      <StatCard label={t.partnerTotals.referrals} value={totals.referrals} icon={Building2} />
      <StatCard label={t.partnerTotals.pending} value={totals.pending} icon={Hourglass} />
      <StatCard label={t.partnerTotals.converted} value={totals.converted} icon={CircleCheck} />
    </dl>
  )
}
