import { Link } from 'react-router-dom'
import RecordListPage from '../../components/RecordListPage'
import { ApplicationBadge } from '../../components/statusBadges'
import { useRecordPage } from '../../hooks/useRecordPage'
import { formatDate } from '../../i18n/format'
import t from '../../i18n'
import { clientApplicationApi } from '../../services/portalService'

export default function MyApplications() {
  return (
    <RecordListPage
      page={useRecordPage(clientApplicationApi.list)}
      title={t.grantApplications}
      searchLabel={t.searchOwnApplications}
      selects={[['status', t.status, Object.entries(t.applicationStatuses)]]}
      emptyText={t.noApplications}
      noMatchesText={t.noMatches}
      renderItem={({ id, grant, submissionDate, status }) => (
        <>
          <div className="min-w-0 flex-1 basis-60 break-words">
            <Link
              to={`/client/applications/${id}`}
              className="font-medium text-blue-800 hover:underline"
            >
              {grant.title}
            </Link>
            <p className="text-slate-600">{grant.institution}</p>
            <p className="text-slate-600">
              {t.applicationFields.submissionDate}:{' '}
              {submissionDate ? formatDate(submissionDate) : '–'}
            </p>
          </div>
          <ApplicationBadge status={status} />
        </>
      )}
    />
  )
}
