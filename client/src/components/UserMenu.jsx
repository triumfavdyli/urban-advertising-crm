import { useState } from 'react'
import { useAuth } from '../hooks/useAuth'
import t from '../i18n'

export default function UserMenu() {
  const { user, logout } = useAuth()
  const [failed, setFailed] = useState(false)

  if (!user) return null

  async function handleLogout() {
    setFailed(false)
    try {
      await logout()
    } catch {
      // The cookie is still valid, so do not pretend the user is logged out.
      setFailed(true)
    }
  }

  return (
    <div className="flex items-center gap-3 text-sm">
      {failed && <span role="alert">{t.logoutError}</span>}
      <span className="hidden sm:inline">
        {user.fullName} · {t.roles[user.role]}
      </span>
      <button
        type="button"
        onClick={handleLogout}
        className="rounded-md border border-current px-3 py-1.5 whitespace-nowrap hover:bg-current/10"
      >
        {t.logOut}
      </button>
    </div>
  )
}
