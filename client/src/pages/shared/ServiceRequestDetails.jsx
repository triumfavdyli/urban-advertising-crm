import BusinessLink from '../../components/BusinessLink'
import DetailRows from '../../components/DetailRows'
import Panel from '../../components/Panel'
import RecordDetailsPage from '../../components/RecordDetailsPage'
import { RequestBadge } from '../../components/statusBadges'
import StatusSelect from '../../components/StatusSelect'
import { useAuth } from '../../hooks/useAuth'
import { formatDateTime } from '../../i18n/format'
import t from '../../i18n'
import { clientRequestApi, requestApi } from '../../services/recordService'

export default function ServiceRequestDetails() {
  const { user } = useAuth()
  const staff = user.role !== 'client'

  return (
    <RecordDetailsPage
      api={staff ? requestApi : clientRequestApi}
      backTo={`${staff ? '/crm' : '/client'}/service-requests`}
      backLabel={t.serviceRequests}
      titleOf={(request) => request.subject}
      badgeOf={(request) => <RequestBadge status={request.status} />}
    >
      {(request, reload) => (
        <>
          <Panel title={t.information}>
            <DetailRows
              labels={t.requestFields}
              rows={{
                ...(staff && { businessId: <BusinessLink business={request.business} /> }),
                requestType: t.requestTypes[request.requestType] ?? request.requestType,
                createdBy: request.createdBy.fullName,
                createdAt: formatDateTime(request.createdAt),
                updatedAt: formatDateTime(request.updatedAt),
              }}
            />
          </Panel>
          {staff && (
            <Panel title={t.status}>
              <StatusSelect
                record={request}
                api={requestApi}
                labels={t.requestStatuses}
                onChanged={reload}
              />
            </Panel>
          )}
          <Panel title={t.requestFields.description}>
            <p className="text-sm break-words whitespace-pre-line">{request.description}</p>
          </Panel>
        </>
      )}
    </RecordDetailsPage>
  )
}
