import { Plus } from 'lucide-react'
import { useState } from 'react'
import ApplicationForm from '../../components/ApplicationForm'
import { secondaryButton } from '../../components/buttonStyles'
import Deadline from '../../components/Deadline'
import DetailRows from '../../components/DetailRows'
import GrantAssistant from '../../components/GrantAssistant'
import GrantForm from '../../components/GrantForm'
import Panel from '../../components/Panel'
import RecordDetailsPage from '../../components/RecordDetailsPage'
import RecordList from '../../components/RecordList'
import SourceLink from '../../components/SourceLink'
import { ApplicationBadge, GrantBadge } from '../../components/statusBadges'
import { useToast } from '../../hooks/useToast'
import { formatDate, formatMoney } from '../../i18n/format'
import t from '../../i18n'
import { requestLimits } from '../../services/grantLimits'
import { grantApi } from '../../services/recordService'

export default function GrantDetails() {
  return (
    <RecordDetailsPage
      api={grantApi}
      backTo="/crm/grants"
      backLabel={t.nav.grants}
      titleOf={(grant) => grant.title}
      badgeOf={(grant) => <GrantBadge grant={grant} />}
      form={GrantForm}
      texts={{
        deleteTitle: t.deleteGrant,
        deleteText: t.deleteGrantText,
        deleted: t.grantDeleted,
      }}
    >
      {(grant, reload) => <GrantContent grant={grant} onChanged={reload} />}
    </RecordDetailsPage>
  )
}

function GrantContent({ grant, onChanged }) {
  const [applying, setApplying] = useState(false)
  const notify = useToast()

  return (
    <>
      <Panel title={t.information}>
        <DetailRows
          labels={t.grantFields}
          rows={{
            institution: grant.institution,
            amount: grant.amount && formatMoney(grant.amount),
            requestLimits: requestLimits(grant).text,
            deadline: (
              <Deadline date={grant.deadline} late={grant.expired} lateText={t.expired} dateOnly />
            ),
            eligibleSectors: grant.eligibleSectors?.replaceAll(',', ', ') ?? t.allSectors,
            sourceUrl: grant.sourceUrl && (
              <SourceLink url={grant.sourceUrl} />
            ),
          }}
        />
      </Panel>
      <Panel
        title={t.nav.applications}
        action={
          grant.status === 'Open' && (
            <button type="button" onClick={() => setApplying(true)} className={secondaryButton}>
              <Plus size={16} aria-hidden="true" />
              {t.newApplication}
            </button>
          )
        }
      >
        <RecordList
          emptyText={t.noApplications}
          items={grant.applications.map((application) => ({
            id: application.id,
            to: `/crm/applications/${application.id}`,
            title: application.business.name,
            detail: application.submissionDate && formatDate(application.submissionDate),
            badge: <ApplicationBadge status={application.status} />,
          }))}
        />
      </Panel>
      <Panel title={t.grantFields.eligibilityCriteria}>
        <p className="text-sm break-words whitespace-pre-line">
          {grant.eligibilityCriteria ?? '–'}
        </p>
      </Panel>
      <Panel title={t.grantFields.description}>
        <p className="text-sm break-words whitespace-pre-line">{grant.description ?? '–'}</p>
      </Panel>
      <GrantAssistant key={grant.updatedAt} grant={grant} />
      {applying && (
        <ApplicationForm
          record={{ grantId: grant.id }}
          onClose={() => setApplying(false)}
          onSaved={() => {
            setApplying(false)
            notify(t.applicationCreated)
            onChanged()
          }}
        />
      )}
    </>
  )
}
