import { Coins, FileText, FolderKanban, HandCoins, Handshake, Inbox } from 'lucide-react'
import { Link } from 'react-router-dom'
import { formatDateTime } from '../i18n/format'
import t from '../i18n'

const KINDS = {
  project: { icon: FolderKanban, statuses: t.projectStatuses, path: '/client/projects' },
  application: { icon: HandCoins, statuses: t.applicationStatuses, path: '/client/applications' },
  service_request: { icon: Inbox, statuses: t.requestStatuses, path: '/client/service-requests' },
  document: { icon: FileText },
  referral: { icon: Handshake, statuses: t.referralStatuses, path: '/partner/referrals' },
  commission: { icon: Coins, statuses: t.commissionStatuses },
}

function describe({ entityType, event, from, to }) {
  if (event === 'created') return t.updateCreated[entityType]
  if (event === 'progress') return `${t.progress}: ${from}% → ${to}%`
  const { statuses } = KINDS[entityType]
  const label = entityType === 'commission' ? t.commission : t.status
  return `${label}: ${statuses[from]} → ${statuses[to]}`
}

export default function UpdateList({ updates, showName = false }) {
  if (updates.length === 0) return <p className="text-sm text-slate-600">{t.noUpdates}</p>
  return (
    <ul className="divide-y divide-slate-200">
      {updates.map((update) => {
        const { icon: Icon, path } = KINDS[update.entityType]
        return (
          <li key={update.id} className="flex gap-3 py-3 text-sm first:pt-0 last:pb-0">
            <Icon size={18} aria-hidden="true" className="mt-0.5 shrink-0 text-blue-800" />
            <div className="min-w-0 break-words">
              {showName && (
                <p className="font-medium">
                  {path ? (
                    <Link
                      to={`${path}/${update.entityId}`}
                      className="text-blue-800 hover:underline"
                    >
                      {update.name}
                    </Link>
                  ) : (
                    update.name
                  )}
                </p>
              )}
              <p>{describe(update)}</p>
              <p className="text-slate-500">{formatDateTime(update.createdAt)}</p>
            </div>
          </li>
        )
      })}
    </ul>
  )
}
