import { Link } from 'react-router-dom'
import CommissionForm from '../../components/CommissionForm'
import CommissionTotals from '../../components/CommissionTotals'
import ConfirmDialog from '../../components/ConfirmDialog'
import RecordListPage from '../../components/RecordListPage'
import RowActions from '../../components/RowActions'
import { CommissionBadge } from '../../components/statusBadges'
import { useRecordPage } from '../../hooks/useRecordPage'
import { useRequest } from '../../hooks/useRequest'
import { formatDate, formatMoney } from '../../i18n/format'
import t from '../../i18n'
import { commissionApi, getCommissionOptions } from '../../services/recordService'

const loadCommissions = async (filters) => ({
  ...(await commissionApi.list(filters)),
  partnerId: filters.partnerId,
})

const nameOf = ({ amount, referral }) => `${formatMoney(amount)}, ${referral.business.name}`

export default function Commissions() {
  const request = useRecordPage(loadCommissions)
  const isCurrent = request.data?.partnerId === request.filters.partnerId
  const page = isCurrent ? request : { ...request, data: null }
  const { data: options } = useRequest(getCommissionOptions)
  const partners = options?.partners ?? []

  return (
    <>
      <RecordListPage
        page={page}
        title={t.nav.commissions}
        actionLabel={t.newCommission}
        searchLabel={t.searchCommissions}
        selects={[
          ['status', t.status, Object.entries(t.commissionStatuses)],
          ['partnerId', t.partner, partners.map(({ id, user }) => [String(id), user.fullName])],
        ]}
        emptyText={t.noCommissions}
        noMatchesText={t.noMatches}
        notice={
          page.data && (
            <div className="mb-6">
              <CommissionTotals totals={page.data.totals} />
              <p className="mt-3 text-sm text-slate-600">{t.commissionsInfo}</p>
            </div>
          )
        }
        renderItem={(commission) => (
          <>
            <div className="min-w-0 flex-1 basis-60 break-words">
              <p className="font-medium">{formatMoney(commission.amount)}</p>
              <p>
                <Link
                  to={`/crm/referrals/${commission.referral.id}`}
                  className="text-blue-800 hover:underline"
                >
                  {commission.referral.business.name}
                </Link>{' '}
                ·{' '}
                <Link
                  to={`/crm/partners/${commission.partner.id}`}
                  className="text-blue-800 hover:underline"
                >
                  {commission.partner.user.fullName}
                </Link>
              </p>
              {commission.paymentDate && (
                <p className="text-slate-600">
                  {t.paidOn}: {formatDate(commission.paymentDate)}
                </p>
              )}
              {commission.notes && (
                <p className="whitespace-pre-line text-slate-600">{commission.notes}</p>
              )}
            </div>
            <div className="flex items-center gap-2">
              <CommissionBadge status={commission.status} />
              <RowActions
                name={nameOf(commission)}
                onEdit={() => page.setEditing(commission)}
                onDelete={() => page.setDeleting(commission)}
              />
            </div>
          </>
        )}
      />
      {page.editing && (
        <CommissionForm
          record={page.editing}
          onClose={() => page.setEditing(null)}
          onSaved={() => page.finish(page.editing.id ? t.changesSaved : t.commissionCreated)}
        />
      )}
      {page.deleting && (
        <ConfirmDialog
          title={t.deleteCommission}
          message={`${nameOf(page.deleting)}: ${t.deleteCommissionText}`}
          confirmLabel={t.delete}
          onClose={() => page.setDeleting(null)}
          onConfirm={async () => {
            await commissionApi.remove(page.deleting.id)
            page.finish(t.commissionDeleted)
          }}
        />
      )}
    </>
  )
}
