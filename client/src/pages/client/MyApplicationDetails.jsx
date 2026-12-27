import { useLocation, useNavigate } from 'react-router-dom'
import ApplicationAnswers from '../../components/ApplicationAnswers'
import ApplicationDocuments from '../../components/ApplicationDocuments'
import Deadline from '../../components/Deadline'
import DetailRows from '../../components/DetailRows'
import FormError from '../../components/FormError'
import Panel from '../../components/Panel'
import RecordDetailsPage from '../../components/RecordDetailsPage'
import SourceLink from '../../components/SourceLink'
import { ApplicationBadge } from '../../components/statusBadges'
import UpdateList from '../../components/UpdateList'
import { formatDate, formatMoney } from '../../i18n/format'
import t from '../../i18n'
import { clientDocumentApi } from '../../services/documentService'
import { clientApplicationApi } from '../../services/portalService'

export default function MyApplicationDetails() {
  const { pathname, state } = useLocation()
  const navigate = useNavigate()
  const failedFiles = state?.failedFiles ?? []

  return (
    <>
      <FormError>
        {failedFiles.length > 0 && `${t.filesFailed} ${failedFiles.join(', ')}`}
      </FormError>
      <RecordDetailsPage
        api={clientApplicationApi}
        backTo="/client/applications"
        backLabel={t.grantApplications}
        titleOf={(application) => application.grant.title}
        badgeOf={(application) => <ApplicationBadge status={application.status} />}
      >
        {({ grant, submissionDate, clientNote, updates, ...application }) => (
          <>
            <Panel title={t.applicationInfo}>
              <DetailRows
                labels={{ ...t.applicationFields, clientNote: t.noteFromAgency }}
                rows={{
                  submissionDate: submissionDate && formatDate(submissionDate),
                  clientNote,
                }}
              />
            </Panel>
            <Panel title={t.updates}>
              <UpdateList updates={updates} />
            </Panel>
            <ApplicationAnswers application={application} />
            <ApplicationDocuments
              applicationId={application.id}
              api={clientDocumentApi}
              canUpload
              onUploaded={() => navigate(pathname, { replace: true })}
            />
            <Panel title={t.grantInfo}>
              <DetailRows
                labels={t.grantFields}
                rows={{
                  institution: grant.institution,
                  amount: grant.amount && formatMoney(grant.amount),
                  deadline: (
                    <Deadline
                      date={grant.deadline}
                      late={grant.expired}
                      lateText={t.expired}
                      dateOnly
                    />
                  ),
                  eligibleSectors: grant.eligibleSectors?.replaceAll(',', ', ') ?? t.allSectors,
                  sourceUrl: grant.sourceUrl && <SourceLink url={grant.sourceUrl} />,
                  eligibilityCriteria: grant.eligibilityCriteria,
                  description: grant.description,
                }}
              />
            </Panel>
          </>
        )}
      </RecordDetailsPage>
    </>
  )
}
