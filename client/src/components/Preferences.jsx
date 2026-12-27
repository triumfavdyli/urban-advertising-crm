import { Moon, Sun } from 'lucide-react'
import { useState } from 'react'
import t, { switchLanguage } from '../i18n'
import { savePreference } from '../services/preferences'

const buttonClass =
  'inline-flex h-9 min-w-9 items-center justify-center rounded-md px-2 text-sm font-medium hover:bg-current/10'

export default function Preferences() {
  const [dark, setDark] = useState(() => document.documentElement.classList.contains('dark'))

  function toggleTheme() {
    document.documentElement.classList.toggle('dark', !dark)
    savePreference('theme', dark ? 'light' : 'dark')
    setDark(!dark)
  }

  const Icon = dark ? Sun : Moon
  const themeLabel = dark ? t.lightMode : t.darkMode
  return (
    <div className="flex items-center">
      <button
        type="button"
        onClick={switchLanguage}
        aria-label={t.switchLanguage}
        title={t.switchLanguage}
        className={buttonClass}
      >
        {t.otherLanguage}
      </button>
      <button
        type="button"
        onClick={toggleTheme}
        aria-label={themeLabel}
        title={themeLabel}
        className={buttonClass}
      >
        <Icon size={18} aria-hidden="true" />
      </button>
    </div>
  )
}
