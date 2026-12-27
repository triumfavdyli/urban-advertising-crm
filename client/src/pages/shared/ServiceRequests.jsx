import { Link } from 'react-router-dom'
import BusinessLink from '../../components/BusinessLink'
import RecordListPage from '../../components/RecordListPage'
import ServiceRequestForm from '../../components/ServiceRequestForm'
import { RequestBadge } from '../../components/statusBadges'
import { useAuth } from '../../hooks/useAuth'
import { useRecordPage } from '../../hooks/useRecordPage'
import { formatDate } from '../../i18n/format'
import t from '../../i18n'
import { clientRequestApi, requestApi } from '../../services/recordService'

export default function ServiceRequests() {
  const { user } = useAuth()
  const staff = user.role !== 'client'
  const page = useRecordPage(staff ? requestApi.list : clientRequestApi.list)

  return (
    <>
      <RecordListPage
        page={page}
        title={t.serviceRequests}
        actionLabel={staff ? undefined : t.newRequest}
        searchLabel={staff ? t.searchRequests : t.searchOwnRequests}
        selects={[['status', t.status, Object.entries(t.requestStatuses)]]}
        emptyText={t.noRequests}
        noMatchesText={t.noMatches}
        renderItem={(request) => (
          <>
            <div className="min-w-0 flex-1 basis-60 break-words">
              <Link
                to={`${staff ? '/crm' : '/client'}/service-requests/${request.id}`}
                className="font-medium text-blue-800 hover:underline"
              >
                {request.subject}
              </Link>
              {staff && (
                <p>
                  <BusinessLink business={request.business} />
                </p>
              )}
              <p className="text-slate-600">
                {t.requestTypes[request.requestType] ?? request.requestType} ·{' '}
                {formatDate(request.createdAt)}
              </p>
            </div>
            <RequestBadge status={request.status} />
          </>
        )}
      />
      {page.editing && (
        <ServiceRequestForm
          record={page.editing}
          onClose={() => page.setEditing(null)}
          onSaved={() => page.finish(t.requestCreated)}
        />
      )}
    </>
  )
}
