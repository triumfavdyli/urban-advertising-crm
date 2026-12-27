import { Link } from 'react-router-dom'
import ApplicationAnswers from '../../components/ApplicationAnswers'
import ApplicationDocuments from '../../components/ApplicationDocuments'
import ApplicationForm from '../../components/ApplicationForm'
import BusinessLink from '../../components/BusinessLink'
import Deadline from '../../components/Deadline'
import DetailRows from '../../components/DetailRows'
import Panel from '../../components/Panel'
import RecordDetailsPage from '../../components/RecordDetailsPage'
import { ApplicationBadge } from '../../components/statusBadges'
import StatusSelect from '../../components/StatusSelect'
import { formatDate } from '../../i18n/format'
import t from '../../i18n'
import { staffDocumentApi } from '../../services/documentService'
import { applicationApi } from '../../services/recordService'

export default function ApplicationDetails() {
  return (
    <RecordDetailsPage
      api={applicationApi}
      backTo="/crm/applications"
      backLabel={t.grantApplications}
      titleOf={(application) => `${application.business.name} – ${application.grant.title}`}
      badgeOf={(application) => <ApplicationBadge status={application.status} />}
      form={ApplicationForm}
      texts={{
        deleteTitle: t.deleteApplication,
        deleteText: t.deleteApplicationText,
        deleted: t.applicationDeleted,
      }}
    >
      {(application, reload) => {
        const { business, grant } = application
        return (
          <>
            <Panel title={t.information}>
              <DetailRows
                labels={t.applicationFields}
                rows={{
                  businessId: <BusinessLink business={business} />,
                  grantId: (
                    <Link
                      to={`/crm/grants/${grant.id}`}
                      className="text-blue-800 hover:underline"
                    >
                      {grant.title}
                    </Link>
                  ),
                  institution: grant.institution,
                  grantDeadline: (
                    <Deadline date={grant.deadline} late={grant.expired} lateText={t.expired} dateOnly />
                  ),
                  submissionDate:
                    application.submissionDate && formatDate(application.submissionDate),
                  assignedEmployee: business.assignedEmployee?.fullName ?? t.notAssigned,
                  createdAt: formatDate(application.createdAt),
                  notes: application.notes,
                  clientNote: application.clientNote,
                }}
              />
            </Panel>
            <Panel title={t.status}>
              <StatusSelect
                record={application}
                api={applicationApi}
                labels={t.applicationStatuses}
                onChanged={reload}
              />
            </Panel>
            <ApplicationAnswers
              application={application}
              submittedBy={application.submittedBy?.fullName}
            />
            <ApplicationDocuments applicationId={application.id} api={staffDocumentApi} />
          </>
        )
      }}
    </RecordDetailsPage>
  )
}
