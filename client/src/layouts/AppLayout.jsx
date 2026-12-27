import { Outlet } from 'react-router-dom'
import Preferences from '../components/Preferences'
import UserMenu from '../components/UserMenu'
import t from '../i18n'

export default function AppLayout() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="flex items-center justify-between gap-4 bg-nav px-4 py-4 text-white sm:px-6">
        <span className="text-lg font-semibold">{t.appName}</span>
        <div className="flex items-center gap-2">
          <Preferences />
          <UserMenu />
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        <Outlet />
      </main>
    </div>
  )
}
