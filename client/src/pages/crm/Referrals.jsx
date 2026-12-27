import { Link } from 'react-router-dom'
import BusinessLink from '../../components/BusinessLink'
import RecordListPage from '../../components/RecordListPage'
import ReferralForm from '../../components/ReferralForm'
import { ReferralBadge } from '../../components/statusBadges'
import { useRecordPage } from '../../hooks/useRecordPage'
import { formatDate } from '../../i18n/format'
import t from '../../i18n'
import { referralApi } from '../../services/recordService'

export default function Referrals() {
  const page = useRecordPage(referralApi.list)

  return (
    <>
      <RecordListPage
        page={page}
        title={t.partnerReferrals}
        actionLabel={t.newReferral}
        searchLabel={t.searchReferrals}
        selects={[['status', t.status, Object.entries(t.referralStatuses)]]}
        emptyText={t.noReferrals}
        noMatchesText={t.noMatches}
        renderItem={({ id, business, partner, referralDate, status }) => (
          <>
            <div className="min-w-0 flex-1 basis-60 break-words">
              <p className="font-medium">
                <BusinessLink business={business} />
              </p>
              <p>
                {partner.user.fullName} · {partner.referralCode}
              </p>
              <p className="text-slate-600">
                {t.referralFields.referralDate}: {formatDate(referralDate)}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <ReferralBadge status={status} />
              <Link
                to={`/crm/referrals/${id}`}
                aria-label={`${t.details}: ${business.name}`}
                className="text-blue-800 hover:underline"
              >
                {t.details}
              </Link>
            </div>
          </>
        )}
      />
      {page.editing && (
        <ReferralForm
          record={page.editing}
          onClose={() => page.setEditing(null)}
          onSaved={() => page.finish(t.referralCreated)}
        />
      )}
    </>
  )
}
