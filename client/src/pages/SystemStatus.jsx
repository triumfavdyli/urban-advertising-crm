import { useEffect, useState } from 'react'
import StatusRow from '../components/StatusRow'
import t from '../i18n'
import { getHealth } from '../services/healthService'

export default function SystemStatus() {
  const [health, setHealth] = useState(null)

  useEffect(() => {
    getHealth().then(setHealth)
  }, [])

  function retry() {
    setHealth(null)
    getHealth().then(setHealth)
  }

  return (
    <section className="max-w-lg rounded-lg border border-slate-200 bg-surface p-6">
      <h1 className="text-xl font-semibold">{t.setupTitle}</h1>
      <p className="mt-1 text-slate-600">{t.setupText}</p>
      <ul className="my-4 divide-y divide-slate-200">
        <StatusRow label={t.server} connected={health?.server} />
        <StatusRow label={t.database} connected={health?.database} />
      </ul>
      <button
        type="button"
        onClick={retry}
        disabled={!health}
        className="rounded-md bg-primary px-4 py-2 text-white hover:bg-primary-hover disabled:opacity-50"
      >
        {t.retry}
      </button>
    </section>
  )
}
