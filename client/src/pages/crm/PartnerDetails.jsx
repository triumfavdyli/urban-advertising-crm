import { useState } from 'react'
import AccountForm from '../../components/AccountForm'
import Badge from '../../components/Badge'
import { secondaryButton } from '../../components/buttonStyles'
import CommissionList from '../../components/CommissionList'
import CommissionTotals from '../../components/CommissionTotals'
import ConfirmDialog from '../../components/ConfirmDialog'
import DetailRows from '../../components/DetailRows'
import Panel from '../../components/Panel'
import RecordDetailsPage from '../../components/RecordDetailsPage'
import RecordList from '../../components/RecordList'
import ReferralTotals from '../../components/ReferralTotals'
import { ReferralBadge } from '../../components/statusBadges'
import ViewAll from '../../components/ViewAll'
import { useToast } from '../../hooks/useToast'
import { formatDate } from '../../i18n/format'
import t from '../../i18n'
import { setAccountActive } from '../../services/accountService'
import { partnerApi } from '../../services/recordService'

export default function PartnerDetails() {
  return (
    <RecordDetailsPage
      api={partnerApi}
      backTo="/crm/partners"
      backLabel={t.nav.partners}
      titleOf={(partner) => partner.user.fullName}
      badgeOf={({ user }) => (
        <Badge color={user.isActive ? 'green' : 'red'}>{user.isActive ? t.active : t.inactive}</Badge>
      )}
    >
      {(partner, reload) => (
        <>
          <div className="grid gap-4 lg:col-span-2">
            <ReferralTotals totals={partner.totals} />
            <CommissionTotals totals={partner.totals.commissions} />
          </div>
          <Account partner={partner} onChanged={reload} />
          <Panel title={t.nav.referrals}>
            <RecordList
              emptyText={t.noReferrals}
              items={partner.referrals.map((referral) => ({
                id: referral.id,
                to: `/crm/referrals/${referral.id}`,
                title: referral.business.name,
                detail: formatDate(referral.referralDate),
                badge: <ReferralBadge status={referral.status} />,
              }))}
            />
          </Panel>
          <Panel
            title={t.nav.commissions}
            action={<ViewAll to={`/crm/commissions?partnerId=${partner.id}`} />}
          >
            <CommissionList commissions={partner.commissions} />
          </Panel>
        </>
      )}
    </RecordDetailsPage>
  )
}

function Account({ partner, onChanged }) {
  const { user } = partner
  const [dialog, setDialog] = useState('')
  const notify = useToast()
  const toggleLabel = user.isActive ? t.deactivate : t.activate

  function finish(message) {
    setDialog('')
    notify(message)
    onChanged()
  }

  return (
    <Panel
      title={t.accountInfo}
      action={
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => setDialog('edit')} className={secondaryButton}>
            {t.edit}
          </button>
          <button type="button" onClick={() => setDialog('status')} className={secondaryButton}>
            {toggleLabel}
          </button>
        </div>
      }
    >
      <DetailRows
        labels={t.accountFields}
        rows={{
          email: user.email,
          referralCode: partner.referralCode,
          companyName: partner.companyName,
          phone: partner.phone,
          notes: partner.notes,
        }}
      />
      {dialog === 'edit' && (
        <AccountForm
          role="partner"
          account={{ ...user, partner: { ...partner, id: user.id } }}
          onClose={() => setDialog('')}
          onSaved={() => finish(t.changesSaved)}
        />
      )}
      {dialog === 'status' && (
        <ConfirmDialog
          title={toggleLabel}
          message={`${user.fullName}: ${user.isActive ? t.deactivateText : t.activateText}`}
          confirmLabel={toggleLabel}
          onClose={() => setDialog('')}
          onConfirm={async () => {
            await setAccountActive(user.id, !user.isActive)
            finish(user.isActive ? t.accountDeactivated : t.accountActivated)
          }}
        />
      )}
    </Panel>
  )
}
