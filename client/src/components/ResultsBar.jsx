import t from '../i18n'
import { secondaryButton } from './buttonStyles'

export default function ResultsBar({ total, filters, onClear }) {
  const filtered = Object.keys(filters).some((name) => name !== 'page')
  return (
    <div className="flex min-h-9 items-center justify-between text-sm text-slate-600">
      <span>
        {t.results}: {total}
      </span>
      {filtered && (
        <button type="button" onClick={onClear} className={secondaryButton}>
          {t.clearFilters}
        </button>
      )}
    </div>
  )
}
