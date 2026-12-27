import LoadState from '../../components/LoadState'
import Panel from '../../components/Panel'
import ReferralCode from '../../components/ReferralCode'
import { useRequest } from '../../hooks/useRequest'
import t from '../../i18n'
import { getPartnerProfile } from '../../services/portalService'

export default function MyReferralCode() {
  const { data, error, reload } = useRequest(getPartnerProfile)
  if (!data) return <LoadState error={error} onRetry={reload} />

  return (
    <>
      <h1 className="text-2xl font-semibold">{t.nav.myCode}</h1>
      <div className="mt-6 grid items-start gap-6 lg:grid-cols-2">
        <Panel title={t.referralCode}>
          <ReferralCode code={data.partner.referralCode} />
        </Panel>
        <Panel title={t.howItWorks}>
          <ol className="list-decimal space-y-2 pl-5 text-sm">
            {t.referralSteps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </Panel>
      </div>
    </>
  )
}
