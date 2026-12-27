import CommissionTotals from '../../components/CommissionTotals'
import LoadState from '../../components/LoadState'
import Panel from '../../components/Panel'
import RecordList from '../../components/RecordList'
import ReferralCode from '../../components/ReferralCode'
import ReferralTotals from '../../components/ReferralTotals'
import { ReferralBadge } from '../../components/statusBadges'
import UpdateList from '../../components/UpdateList'
import ViewAll from '../../components/ViewAll'
import { useAuth } from '../../hooks/useAuth'
import { useRequest } from '../../hooks/useRequest'
import { formatDate } from '../../i18n/format'
import t from '../../i18n'
import { getPartnerDashboard } from '../../services/portalService'

export default function PartnerDashboard() {
  const { user } = useAuth()
  const { data, error, reload } = useRequest(getPartnerDashboard)
  if (!data) return <LoadState error={error} onRetry={reload} />

  const { partner, totals } = data
  return (
    <>
      <h1 className="text-2xl font-semibold break-words">
        {t.welcome}, {user.fullName}
      </h1>
      {partner.companyName && <p className="mt-1 text-slate-600">{partner.companyName}</p>}

      <div className="mt-6 grid gap-4">
        <Panel
          title={t.nav.myCode}
          action={<ViewAll to="/partner/code" label={t.howItWorks} />}
        >
          <ReferralCode code={partner.referralCode} />
        </Panel>
        <ReferralTotals totals={totals} />
        <CommissionTotals totals={totals.commissions} />
      </div>

      <div className="mt-6 grid items-start gap-6 lg:grid-cols-2">
        <Panel title={t.latestReferrals} action={<ViewAll to="/partner/referrals" />}>
          <RecordList
            emptyText={t.noOwnReferrals}
            items={data.referrals.map((referral) => ({
              id: referral.id,
              to: `/partner/referrals/${referral.id}`,
              title: referral.business.name,
              detail: formatDate(referral.referralDate),
              badge: <ReferralBadge status={referral.status} />,
            }))}
          />
        </Panel>
        <Panel title={t.referralActivity}>
          <UpdateList updates={data.updates} showName />
        </Panel>
      </div>
    </>
  )
}
