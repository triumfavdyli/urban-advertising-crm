import { Link } from 'react-router-dom'
import Deadline from '../../components/Deadline'
import GrantForm from '../../components/GrantForm'
import RecordListPage from '../../components/RecordListPage'
import { GrantBadge } from '../../components/statusBadges'
import { useRecordPage } from '../../hooks/useRecordPage'
import { useRequest } from '../../hooks/useRequest'
import { formatMoney } from '../../i18n/format'
import t from '../../i18n'
import { getGrantOptions, grantApi } from '../../services/recordService'

const same = (values = []) => values.map((value) => [value, value])

export default function Grants() {
  const page = useRecordPage(grantApi.list)
  const { data: options, reload: reloadOptions } = useRequest(getGrantOptions)

  return (
    <>
      <RecordListPage
        page={page}
        title={t.nav.grants}
        actionLabel={t.newGrant}
        searchLabel={t.searchGrants}
        selects={[
          ['status', t.status, Object.entries(t.grantStatuses)],
          ['institution', t.grantFields.institution, same(options?.institutions)],
          ['sector', t.sector, same(options?.sectors)],
        ]}
        emptyText={t.noGrants}
        noMatchesText={t.noMatches}
        renderItem={(grant) => (
          <>
            <div className="min-w-0 flex-1 basis-60 break-words">
              <Link
                to={`/crm/grants/${grant.id}`}
                className="font-medium text-blue-800 hover:underline"
              >
                {grant.title}
              </Link>
              <p className="text-slate-600">{grant.institution}</p>
              <p className="text-slate-600">
                {grant.eligibleSectors?.replaceAll(',', ', ') ?? t.allSectors}
              </p>
              <Deadline date={grant.deadline} late={grant.expired} lateText={t.expired} />
            </div>
            <div className="flex flex-col items-end gap-1">
              <GrantBadge grant={grant} />
              {grant.amount && <span className="font-medium">{formatMoney(grant.amount)}</span>}
            </div>
          </>
        )}
      />
      {page.editing && (
        <GrantForm
          record={page.editing}
          onClose={() => page.setEditing(null)}
          onSaved={() => {
            page.finish(t.grantCreated)
            reloadOptions()
          }}
        />
      )}
    </>
  )
}
