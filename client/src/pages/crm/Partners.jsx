import { Link } from 'react-router-dom'
import AccountForm from '../../components/AccountForm'
import Badge from '../../components/Badge'
import RecordListPage from '../../components/RecordListPage'
import { useRecordPage } from '../../hooks/useRecordPage'
import { formatMoney } from '../../i18n/format'
import t from '../../i18n'
import { partnerApi } from '../../services/recordService'

export default function Partners() {
  const page = useRecordPage(partnerApi.list)

  return (
    <>
      <RecordListPage
        page={page}
        title={t.nav.partners}
        actionLabel={t.newPartner}
        searchLabel={t.searchPartners}
        selects={[]}
        emptyText={t.noPartners}
        noMatchesText={t.noMatches}
        renderItem={({ id, user, companyName, referralCode, totals }) => (
          <>
            <div className="min-w-0 flex-1 basis-60 break-words">
              <Link
                to={`/crm/partners/${id}`}
                className="font-medium text-blue-800 hover:underline"
              >
                {user.fullName}
              </Link>{' '}
              {!user.isActive && <Badge color="red">{t.inactive}</Badge>}
              <p className="text-slate-600">
                {[companyName, user.email].filter(Boolean).join(' · ')}
              </p>
              <p className="text-slate-600">
                {t.referralCode}: {referralCode}
              </p>
            </div>
            <div className="text-slate-600 sm:text-right">
              <p>
                {t.partnerTotals.referrals}: {totals.referrals}
              </p>
              <p>
                {t.partnerTotals.unpaid}: {formatMoney(totals.commissions.unpaid)}
              </p>
            </div>
          </>
        )}
      />
      {page.editing && (
        <AccountForm
          role="partner"
          onClose={() => page.setEditing(null)}
          onSaved={() => page.finish(t.accountCreated)}
        />
      )}
    </>
  )
}
