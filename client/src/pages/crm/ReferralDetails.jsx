import { Plus } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import BusinessLink from '../../components/BusinessLink'
import { secondaryButton } from '../../components/buttonStyles'
import CommissionForm from '../../components/CommissionForm'
import CommissionList from '../../components/CommissionList'
import DetailRows from '../../components/DetailRows'
import Panel from '../../components/Panel'
import RecordDetailsPage from '../../components/RecordDetailsPage'
import ReferralForm from '../../components/ReferralForm'
import { ReferralBadge } from '../../components/statusBadges'
import StatusSelect from '../../components/StatusSelect'
import { useAuth } from '../../hooks/useAuth'
import { useToast } from '../../hooks/useToast'
import { formatDate } from '../../i18n/format'
import t from '../../i18n'
import { referralApi } from '../../services/recordService'

export default function ReferralDetails() {
  const isAdmin = useAuth().user.role === 'admin'

  return (
    <RecordDetailsPage
      api={referralApi}
      backTo="/crm/referrals"
      backLabel={t.partnerReferrals}
      titleOf={({ business, partner }) => `${business.name} – ${partner.user.fullName}`}
      badgeOf={(referral) => <ReferralBadge status={referral.status} />}
      form={ReferralForm}
      texts={{
        deleteTitle: t.deleteReferral,
        deleteText: t.deleteReferralText,
        deleted: t.referralDeleted,
      }}
    >
      {(referral, reload) => {
        const { business, partner } = referral
        return (
          <>
            <Panel title={t.information}>
              <DetailRows
                labels={t.referralFields}
                rows={{
                  businessId: <BusinessLink business={business} />,
                  partnerId: isAdmin ? (
                    <Link
                      to={`/crm/partners/${partner.id}`}
                      className="text-blue-800 hover:underline"
                    >
                      {partner.user.fullName}
                    </Link>
                  ) : (
                    partner.user.fullName
                  ),
                  referralCode: partner.referralCode,
                  referralDate: formatDate(referral.referralDate),
                  assignedEmployee: business.assignedEmployee?.fullName ?? t.notAssigned,
                  notes: referral.notes,
                }}
              />
            </Panel>
            <Panel title={t.status}>
              <StatusSelect
                record={referral}
                api={referralApi}
                labels={t.referralStatuses}
                onChanged={reload}
              />
              <p className="mt-2 text-sm text-slate-600">{t.referralStatusHint}</p>
            </Panel>
            {isAdmin && <Commissions referral={referral} onChanged={reload} />}
          </>
        )
      }}
    </RecordDetailsPage>
  )
}

function Commissions({ referral, onChanged }) {
  const [adding, setAdding] = useState(false)
  const notify = useToast()

  return (
    <Panel
      title={t.nav.commissions}
      action={
        <button type="button" onClick={() => setAdding(true)} className={secondaryButton}>
          <Plus size={16} aria-hidden="true" />
          {t.newCommission}
        </button>
      }
    >
      <CommissionList commissions={referral.commissions} />
      {adding && (
        <CommissionForm
          record={{ referralId: referral.id }}
          onClose={() => setAdding(false)}
          onSaved={() => {
            setAdding(false)
            notify(t.commissionCreated)
            onChanged()
          }}
        />
      )}
    </Panel>
  )
}
