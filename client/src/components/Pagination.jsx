import t from '../i18n'
import { secondaryButton } from './buttonStyles'

export default function Pagination({ page, pageCount, onChange }) {
  if (pageCount <= 1) return null
  return (
    <nav aria-label={t.pages} className="mt-4 flex items-center justify-between gap-4 text-sm">
      <button
        type="button"
        disabled={page <= 1}
        onClick={() => onChange(page - 1)}
        className={secondaryButton}
      >
        {t.previous}
      </button>
      <span>
        {t.page} {page} / {pageCount}
      </span>
      <button
        type="button"
        disabled={page >= pageCount}
        onClick={() => onChange(page + 1)}
        className={secondaryButton}
      >
        {t.next}
      </button>
    </nav>
  )
}
