import { NavLink } from 'react-router-dom'
import t from '../i18n'

const itemClass = 'flex items-center gap-3 rounded-md px-3 py-2 text-sm'

export default function Sidebar({ items, counts = {}, onNavigate }) {
  return (
    <div className="flex h-full flex-col overflow-y-auto bg-nav text-white">
      <div className="px-6 py-5 text-lg font-semibold">{t.appName}</div>
      <nav aria-label={t.mainNavigation} className="px-3 pb-6">
        <ul className="space-y-1">
          {items.map(({ label, icon, to, end }) => {
            const Icon = icon
            return (
              <li key={label}>
                {to ? (
                  <NavLink
                    to={to}
                    end={end}
                    onClick={onNavigate}
                    className={({ isActive }) =>
                      `${itemClass} font-medium ${isActive ? 'bg-nav-active' : 'hover:bg-nav-hover'}`
                    }
                  >
                    <Icon size={18} aria-hidden="true" />
                    {label}
                    {counts[to] > 0 && (
                      <span className="ml-auto rounded-full bg-white px-2 text-xs font-semibold text-nav">
                        {counts[to]}
                      </span>
                    )}
                  </NavLink>
                ) : (
                  <span className={`${itemClass} text-white/60`}>
                    <Icon size={18} aria-hidden="true" />
                    {label}
                    <span className="ml-auto text-xs">{t.soon}</span>
                  </span>
                )}
              </li>
            )
          })}
        </ul>
      </nav>
    </div>
  )
}
