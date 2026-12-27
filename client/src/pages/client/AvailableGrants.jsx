import { Link } from 'react-router-dom'
import Deadline from '../../components/Deadline'
import RecordListPage from '../../components/RecordListPage'
import { useRecordPage } from '../../hooks/useRecordPage'
import { formatMoney } from '../../i18n/format'
import t from '../../i18n'
import { clientGrantApi } from '../../services/portalService'

export default function AvailableGrants() {
  return (
    <RecordListPage
      page={useRecordPage(clientGrantApi.list)}
      title={t.nav.availableGrants}
      searchLabel={t.searchGrants}
      selects={[]}
      emptyText={t.noAvailableGrants}
      noMatchesText={t.noMatches}
      renderItem={(grant) => (
        <>
          <div className="min-w-0 flex-1 basis-60 break-words">
            <Link
              to={`/client/grants/${grant.id}`}
              className="font-medium text-blue-800 hover:underline"
            >
              {grant.title}
            </Link>
            <p className="text-slate-600">{grant.institution}</p>
            <Deadline date={grant.deadline} />
            <p className="text-slate-600">
              {t.grantFields.eligibleSectors}:{' '}
              {grant.eligibleSectors?.replaceAll(',', ', ') ?? t.allSectors}
            </p>
            {grant.description && <p className="mt-2 line-clamp-2">{grant.description}</p>}
            {grant.eligibilityCriteria && (
              <p className="mt-2 line-clamp-2">
                <span className="font-medium">{t.grantFields.eligibilityCriteria}:</span>{' '}
                {grant.eligibilityCriteria}
              </p>
            )}
          </div>
          {grant.amount && <span className="font-medium">{formatMoney(grant.amount)}</span>}
        </>
      )}
    />
  )
}
