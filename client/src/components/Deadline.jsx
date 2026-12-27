import { CircleAlert } from 'lucide-react'
import { formatDate } from '../i18n/format'
import t from '../i18n'

export default function Deadline({ date, late, lateText, dateOnly = false }) {
  if (!date) return <span className="text-slate-600">{t.noDeadline}</span>
  return (
    <span
      className={`inline-flex flex-wrap items-center gap-1 ${late ? 'font-medium text-red-700' : 'text-slate-600'}`}
    >
      {late && <CircleAlert size={14} aria-hidden="true" />}
      {!dateOnly && `${t.deadline}: `}
      {formatDate(date)}
      {late && ` · ${lateText}`}
    </span>
  )
}
