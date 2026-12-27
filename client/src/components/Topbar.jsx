import { Menu } from 'lucide-react'
import t from '../i18n'
import Preferences from './Preferences'
import UserMenu from './UserMenu'

export default function Topbar({ title, onOpenMenu }) {
  return (
    <header className="flex items-center gap-2 border-b border-slate-200 bg-surface px-4 py-3 sm:gap-3 sm:px-6">
      <button
        type="button"
        onClick={onOpenMenu}
        aria-label={t.openMenu}
        className="rounded-md p-2 hover:bg-slate-100 lg:hidden"
      >
        <Menu size={20} aria-hidden="true" />
      </button>
      <span className="font-medium">{title}</span>
      <div className="ml-auto flex items-center gap-2 sm:gap-3">
        <Preferences />
        <UserMenu />
      </div>
    </header>
  )
}
