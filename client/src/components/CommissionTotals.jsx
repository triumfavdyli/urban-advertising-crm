import { CircleCheck, Coins, Hourglass } from 'lucide-react'
import { formatMoney } from '../i18n/format'
import t from '../i18n'
import StatCard from './StatCard'

export default function CommissionTotals({ totals }) {
  return (
    <dl className="grid gap-4 sm:grid-cols-3">
      <StatCard
        label={t.partnerTotals.commissions}
        value={formatMoney(totals.total)}
        icon={Coins}
      />
      <StatCard label={t.partnerTotals.paid} value={formatMoney(totals.paid)} icon={CircleCheck} />
      <StatCard
        label={t.partnerTotals.unpaid}
        value={formatMoney(totals.unpaid)}
        icon={Hourglass}
      />
    </dl>
  )
}
