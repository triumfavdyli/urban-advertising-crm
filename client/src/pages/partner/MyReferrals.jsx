import { Link } from 'react-router-dom'
import RecordListPage from '../../components/RecordListPage'
import { ReferralBadge } from '../../components/statusBadges'
import { useRecordPage } from '../../hooks/useRecordPage'
import { formatDate } from '../../i18n/format'
import t from '../../i18n'
import { ownReferralApi } from '../../services/portalService'

export default function MyReferrals() {
  return (
    <RecordListPage
      page={useRecordPage(ownReferralApi.list)}
      title={t.nav.myReferrals}
      searchLabel={t.searchOwnReferrals}
      selects={[['status', t.status, Object.entries(t.referralStatuses)]]}
      emptyText={t.noOwnReferrals}
      noMatchesText={t.noMatches}
      renderItem={(referral) => (
        <>
          <div className="min-w-0 flex-1 basis-60 break-words">
            <Link
              to={`/partner/referrals/${referral.id}`}
              className="font-medium text-blue-800 hover:underline"
            >
              {referral.business.name}
            </Link>
            <p className="text-slate-600">
              {t.referralFields.referralDate}: {formatDate(referral.referralDate)}
            </p>
          </div>
          <ReferralBadge status={referral.status} />
        </>
      )}
    />
  )
}
