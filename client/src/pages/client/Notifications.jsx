import { CheckCheck } from 'lucide-react'
import { useCallback, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { secondaryButton } from '../../components/buttonStyles'
import FilterSelect from '../../components/FilterSelect'
import FormError from '../../components/FormError'
import LoadState from '../../components/LoadState'
import NotificationList from '../../components/NotificationList'
import Pagination from '../../components/Pagination'
import { useAuth } from '../../hooks/useAuth'
import { useFilters } from '../../hooks/useFilters'
import { useRequest } from '../../hooks/useRequest'
import t from '../../i18n'
import { errorText } from '../../services/errors'
import { NOTIFICATIONS_BY_ROLE } from '../../services/portalService'

export default function Notifications() {
  const { user } = useAuth()
  const api = NOTIFICATIONS_BY_ROLE[user.role]
  const { unread, refreshUnread } = useOutletContext()
  const { filters, setFilter } = useFilters()
  const { data, error, reload } = useRequest(
    useCallback(() => api.list(filters), [api, filters]),
  )
  const [actionError, setActionError] = useState('')

  async function run(action) {
    setActionError('')
    try {
      await action()
      reload()
      refreshUnread()
    } catch (err) {
      setActionError(errorText(err))
    }
  }

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">{t.nav.notifications}</h1>
          <p role="status" className="mt-1 text-sm text-slate-600">
            {t.unreadNotifications}: {unread}
          </p>
        </div>
        <button
          type="button"
          onClick={() => run(api.markAllRead)}
          disabled={unread === 0}
          className={secondaryButton}
        >
          <CheckCheck size={16} aria-hidden="true" />
          {t.markAllRead}
        </button>
      </div>
      <div className="mt-6 max-w-xs">
        <FilterSelect
          label={t.status}
          value={filters.isRead}
          options={Object.entries(t.readFilters)}
          onChange={(value) => setFilter('isRead', value)}
        />
      </div>
      <div className="mt-6">
        <FormError>{actionError}</FormError>
        {!data ? (
          <LoadState error={error} onRetry={reload} />
        ) : (
          <>
            <div className="rounded-lg border border-slate-200 bg-surface p-5">
              <NotificationList
                notifications={data.items}
                onRead={(id) => run(() => api.markRead(id))}
              />
            </div>
            <Pagination
              page={data.page}
              pageCount={data.pageCount}
              onChange={(value) => setFilter('page', String(value))}
            />
          </>
        )}
      </div>
    </>
  )
}
