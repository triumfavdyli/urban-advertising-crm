import { Link } from 'react-router-dom'
import ApplicationForm from '../../components/ApplicationForm'
import Badge from '../../components/Badge'
import BusinessLink from '../../components/BusinessLink'
import RecordListPage from '../../components/RecordListPage'
import { ApplicationBadge } from '../../components/statusBadges'
import { useRecordPage } from '../../hooks/useRecordPage'
import { useRequest } from '../../hooks/useRequest'
import { formatDate } from '../../i18n/format'
import t from '../../i18n'
import { applicationApi, getApplicationOptions } from '../../services/recordService'

export default function Applications() {
  const page = useRecordPage(applicationApi.list)
  const { data: options } = useRequest(getApplicationOptions)
  const businesses = options?.businesses ?? []
  const grants = options?.grants ?? []

  return (
    <>
      <RecordListPage
        page={page}
        title={t.grantApplications}
        actionLabel={t.newApplication}
        searchLabel={t.searchApplications}
        selects={[
          ['status', t.status, Object.entries(t.applicationStatuses)],
          ['businessId', t.business, businesses.map(({ id, name }) => [String(id), name])],
          ['grantId', t.applicationFields.grantId, grants.map(({ id, title }) => [String(id), title])],
        ]}
        emptyText={t.noApplications}
        noMatchesText={t.noMatches}
        renderItem={(application) => (
          <>
            <div className="min-w-0 flex-1 basis-60 break-words">
              <Link
                to={`/crm/applications/${application.id}`}
                className="font-medium text-blue-800 hover:underline"
              >
                {application.grant.title}
              </Link>
              <p>
                <BusinessLink business={application.business} />
              </p>
              <p className="text-slate-600">
                {t.applicationFields.submissionDate}:{' '}
                {application.submissionDate ? formatDate(application.submissionDate) : '–'}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {application.submittedById && <Badge>{t.fromClient}</Badge>}
              <ApplicationBadge status={application.status} />
            </div>
          </>
        )}
      />
      {page.editing && (
        <ApplicationForm
          record={page.editing}
          onClose={() => page.setEditing(null)}
          onSaved={() => page.finish(t.applicationCreated)}
        />
      )}
    </>
  )
}
