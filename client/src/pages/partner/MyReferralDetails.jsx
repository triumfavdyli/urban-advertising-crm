import CommissionList from '../../components/CommissionList'
import DetailRows from '../../components/DetailRows'
import Panel from '../../components/Panel'
import RecordDetailsPage from '../../components/RecordDetailsPage'
import { ReferralBadge } from '../../components/statusBadges'
import UpdateList from '../../components/UpdateList'
import { formatDate } from '../../i18n/format'
import t from '../../i18n'
import { ownReferralApi } from '../../services/portalService'

export default function MyReferralDetails() {
  return (
    <RecordDetailsPage
      api={ownReferralApi}
      backTo="/partner/referrals"
      backLabel={t.nav.myReferrals}
      titleOf={(referral) => referral.business.name}
      badgeOf={(referral) => <ReferralBadge status={referral.status} />}
    >
      {(referral) => (
        <>
          <Panel title={t.information}>
            <DetailRows
              labels={t.referralFields}
              rows={{
                businessId: referral.business.name,
                referralDate: formatDate(referral.referralDate),
                status: t.referralStatuses[referral.status],
              }}
            />
          </Panel>
          <Panel title={t.nav.commissions}>
            <CommissionList commissions={referral.commissions} />
          </Panel>
          <Panel title={t.updates}>
            <UpdateList updates={referral.updates} />
          </Panel>
        </>
      )}
    </RecordDetailsPage>
  )
}
