import { Suspense, useRef } from 'react'
import { Outlet } from 'react-router-dom'
import Sidebar from '../components/Sidebar'
import Topbar from '../components/Topbar'
import { useAuth } from '../hooks/useAuth'
import { useUnreadCount } from '../hooks/useUnreadCount'
import t from '../i18n'
import { NOTIFICATIONS_BY_ROLE } from '../services/portalService'
import { NAV_BY_ROLE } from './navigation'

export default function PortalLayout() {
  const { user } = useAuth()
  const drawer = useRef(null)
  const items = NAV_BY_ROLE[user.role]
  const notifications = NOTIFICATIONS_BY_ROLE[user.role]
  const { unread, refresh } = useUnreadCount(notifications)
  const counts = notifications && { [notifications.page]: unread }
  const closeDrawer = () => drawer.current.close()

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 lg:pl-64">
      <aside className="fixed inset-y-0 left-0 hidden w-64 lg:block">
        <Sidebar items={items} counts={counts} />
      </aside>

      <dialog
        ref={drawer}
        aria-label={t.mainNavigation}
        onClick={(event) => event.target === drawer.current && closeDrawer()}
        className="m-0 h-dvh max-h-none w-64 backdrop:bg-black/60"
      >
        <Sidebar items={items} counts={counts} onNavigate={closeDrawer} />
      </dialog>

      <Topbar title={t.portals[user.role]} onOpenMenu={() => drawer.current.showModal()} />
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        <Suspense fallback={<p>{t.loading}</p>}>
          <Outlet context={{ unread, refreshUnread: refresh }} />
        </Suspense>
      </main>
    </div>
  )
}
