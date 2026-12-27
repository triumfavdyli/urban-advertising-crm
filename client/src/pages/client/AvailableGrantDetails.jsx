import { Send } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { primaryButton } from '../../components/buttonStyles'
import DetailRows from '../../components/DetailRows'
import GrantApplyForm from '../../components/GrantApplyForm'
import Panel from '../../components/Panel'
import RecordDetailsPage from '../../components/RecordDetailsPage'
import SourceLink from '../../components/SourceLink'
import { GrantBadge } from '../../components/statusBadges'
import { formatDate, formatMoney } from '../../i18n/format'
import t from '../../i18n'
import { requestLimits } from '../../services/grantLimits'
import { clientGrantApi } from '../../services/portalService'

export default function AvailableGrantDetails() {
  return (
    <RecordDetailsPage
      api={clientGrantApi}
      backTo="/client/grants"
      backLabel={t.nav.availableGrants}
      titleOf={(grant) => grant.title}
      badgeOf={(grant) => <GrantBadge grant={grant} />}
    >
      {(grant) => (
        <>
          <Panel title={t.information}>
            <DetailRows
              labels={t.grantFields}
              rows={{
                institution: grant.institution,
                amount: grant.amount && formatMoney(grant.amount),
                requestLimits: requestLimits(grant).text,
                deadline: formatDate(grant.deadline),
                eligibleSectors: grant.eligibleSectors?.replaceAll(',', ', ') ?? t.allSectors,
                sourceUrl: grant.sourceUrl && <SourceLink url={grant.sourceUrl} />,
              }}
            />
            <Apply grant={grant} />
          </Panel>
          <Panel title={t.grantFields.eligibilityCriteria}>
            <p className="text-sm break-words whitespace-pre-line">
              {grant.eligibilityCriteria ?? '–'}
            </p>
          </Panel>
          <Panel title={t.grantFields.description}>
            <p className="text-sm break-words whitespace-pre-line">{grant.description ?? '–'}</p>
          </Panel>
        </>
      )}
    </RecordDetailsPage>
  )
}

function Apply({ grant }) {
  const [applying, setApplying] = useState(false)

  if (grant.applicationId) {
    return (
      <p className="mt-5 rounded-md bg-blue-50 px-3 py-2 text-sm">
        {t.alreadyApplied}{' '}
        <Link
          to={`/client/applications/${grant.applicationId}`}
          className="font-medium text-blue-800 hover:underline"
        >
          {t.viewApplication}
        </Link>
      </p>
    )
  }
  return (
    <>
      <button type="button" onClick={() => setApplying(true)} className={`mt-5 ${primaryButton}`}>
        <Send size={16} aria-hidden="true" />
        {t.applyForGrant}
      </button>
      {applying && <GrantApplyForm grant={grant} onClose={() => setApplying(false)} />}
    </>
  )
}
