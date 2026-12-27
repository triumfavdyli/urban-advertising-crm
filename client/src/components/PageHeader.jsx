import { Plus } from 'lucide-react'
import { primaryButton } from './buttonStyles'

export default function PageHeader({ title, actionLabel, onAction }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-2xl font-semibold">{title}</h1>
      {actionLabel && (
        <button type="button" onClick={onAction} className={primaryButton}>
          <Plus size={16} aria-hidden="true" />
          {actionLabel}
        </button>
      )}
    </div>
  )
}
