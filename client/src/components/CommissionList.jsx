import { formatDate, formatMoney } from '../i18n/format'
import t from '../i18n'
import RecordList from './RecordList'
import { CommissionBadge } from './statusBadges'

export default function CommissionList({ commissions }) {
  return (
    <RecordList
      emptyText={t.noCommissions}
      items={commissions.map((commission) => ({
        id: commission.id,
        title: formatMoney(commission.amount),
        detail: [
          commission.referral?.business.name,
          commission.paymentDate && `${t.paidOn}: ${formatDate(commission.paymentDate)}`,
        ]
          .filter(Boolean)
          .join(' · '),
        badge: <CommissionBadge status={commission.status} />,
      }))}
    />
  )
}
