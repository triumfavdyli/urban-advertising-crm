import { Link } from 'react-router-dom'
import CommissionTotals from '../../components/CommissionTotals'
import RecordListPage from '../../components/RecordListPage'
import { CommissionBadge } from '../../components/statusBadges'
import { useRecordPage } from '../../hooks/useRecordPage'
import { formatDate, formatMoney } from '../../i18n/format'
import t from '../../i18n'
import { ownCommissionApi } from '../../services/portalService'

export default function MyCommissions() {
  const page = useRecordPage(ownCommissionApi.list)

  return (
    <RecordListPage
      page={page}
      title={t.nav.commissions}
      searchLabel={t.searchOwnReferrals}
      selects={[['status', t.status, Object.entries(t.commissionStatuses)]]}
      emptyText={t.noCommissions}
      noMatchesText={t.noMatches}
      notice={
        page.data && (
          <div className="mb-6">
            <CommissionTotals totals={page.data.totals} />
          </div>
        )
      }
      renderItem={({ id, amount, status, paymentDate, createdAt, referral }) => (
        <>
          <div className="min-w-0 flex-1 basis-60 break-words">
            <p className="font-medium">{formatMoney(amount)}</p>
            <Link
              to={`/partner/referrals/${referral.id}`}
              aria-describedby={`commission-${id}`}
              className="text-blue-800 hover:underline"
            >
              {referral.business.name}
            </Link>
            <p id={`commission-${id}`} className="text-slate-600">
              {t.recordedOn}: {formatDate(createdAt)}
              {paymentDate && ` · ${t.paidOn}: ${formatDate(paymentDate)}`}
            </p>
          </div>
          <CommissionBadge status={status} />
        </>
      )}
    />
  )
}
